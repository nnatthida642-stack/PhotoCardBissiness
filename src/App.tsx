/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  RotateCcw, 
  RotateCw, 
  Trash2, 
  Plus, 
  Printer, 
  Download, 
  Sparkles,
  HelpCircle,
  FileCheck,
  Undo2,
  Redo2,
  Settings,
  ShieldCheck,
  Zap,
  Layers,
  Heart
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import Canvas from './components/Canvas';
import PropertiesPanel from './components/PropertiesPanel';
import PrintPreview from './components/PrintPreview';
import { EmployeeIDCard, EmployeeData, CardSideDesign, CardElement, CardSizePreset, CardSize, LayoutOrientation, CardTemplate } from './types';
import { PREDEFINED_TEMPLATES, CARD_SIZES, deepClone } from './utils';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

// Main persistent storage key
const LOCAL_STORAGE_KEY = 'thai-id-card-designer-save-state';

export default function App() {
  // 1. Core state definition
  const [designState, setDesignState] = useState<EmployeeIDCard>(() => {
    // Attempt local storage parse to resume progress seamlessly
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Could not read localStorage save state, loading default modern blue');
    }

    // Default template structure based on Modern Blue (Preset 0)
    const baseTpl = PREDEFINED_TEMPLATES[0];
    return {
      id: 'default-project',
      name: 'แบบบัตรพนักงานใหม่',
      sizePreset: 'thai-company',
      customWidthCm: 9.5,
      customHeightCm: 5.5,
      orientation: 'portrait',
      themeColor: baseTpl.themeColor,
      front: deepClone(baseTpl.front),
      back: deepClone(baseTpl.back)
    };
  });

  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Default single employee details data
  const [employeeData, setEmployeeData] = useState<EmployeeData>({
    id: 'EMP-99446',
    employeeCode: 'TH-99446',
    name: 'ณัฐรดา สิริวรโชติ',
    position: 'Senior System Analyst',
    department: 'ฝ่ายพัฒนาระบบเทคโนโลยีสารสนเทศ',
    phone: '+66(0) 89 994 4645',
    email: 'nnatthida@technologycorp.com',
    photo: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=256&auto=format&fit=crop',
    startDate: '100_0_0_0', // Encoding string representing photo adjustments: zoom_rotate_offsetX_offsetY
    companyAddress: '123 ชั้น 18 อาคารพญาไท สเตชั่น ถนนพญาไท แขวงทุ่งพญาไท เขตราชเทวี กรุงเทพฯ 10400',
    cardConditions: 'บัตรนี้เป็นทรัพย์สินของบริษัทฯ ใช้สำหรับแสดงตนเพื่อเข้า-ออกพื้นที่ทำงานอย่างปลอดภัยและลงเวลาทำงาน หากเก็บได้กรุณาส่งคืนตามที่อยู่บริษัท',
    companyContact: 'โทร 02-123-4567 ต่อ 99 (ฝ่ายประชาสัมพันธ์/HR) หรืออีเมล hr@corp-technology.com',
    rfidCode: 'RFID001-99446-A',
    workHistory: 'เริ่มงานเมื่อ 01/02/2024 - ได้รับประเมินผลการทำงานยอดเยี่ยมระดับเกรด A ประจำปี 2025',
    contractType: 'Full-Time (พนักงานประจำ)',
    idVerified: true
  });

  // Batch print dataset storage
  const [batchRecords, setBatchRecords] = useState<EmployeeData[]>([]);
  const [activeBatchIndex, setActiveBatchIndex] = useState<number | null>(null);

  // Modal print visibility toggler
  const [showPrintPreview, setShowPrintPreview] = useState<boolean>(false);

  // 2. Undo-Redo Stack State
  const [historyStack, setHistoryStack] = useState<EmployeeIDCard[]>([]);
  const [historyPointer, setHistoryPointer] = useState<number>(-1);

  // Synchronize designState with auto-saved local storage on modifications
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(designState));
    } catch (e) {
      console.error('LocalStorage save limit exceeded');
    }
  }, [designState]);

  // Push new historical coordinates to state stack
  const pushHistoryState = (updatedState: EmployeeIDCard) => {
    const updatedHistory = historyStack.slice(0, historyPointer + 1);
    updatedHistory.push(deepClone(updatedState));
    
    // Cap at maximum of 50 actions for safe memory bounds
    if (updatedHistory.length > 50) {
      updatedHistory.shift();
    }

    setHistoryStack(updatedHistory);
    setHistoryPointer(updatedHistory.length - 1);
  };

  const handleUndoAction = () => {
    if (historyPointer > 0) {
      const prevPointer = historyPointer - 1;
      setHistoryPointer(prevPointer);
      setDesignState(deepClone(historyStack[prevPointer]));
      setSelectedElementId(null);
    }
  };

  const handleRedoAction = () => {
    if (historyPointer < historyStack.length - 1) {
      const nextPointer = historyPointer + 1;
      setHistoryPointer(nextPointer);
      setDesignState(deepClone(historyStack[nextPointer]));
      setSelectedElementId(null);
    }
  };

  // Capture first base layout in history on initial boot
  useEffect(() => {
    if (historyStack.length === 0) {
      setHistoryStack([deepClone(designState)]);
      setHistoryPointer(0);
    }
  }, []);

  // Set card design properties
  const updateDesignStateInHistory = (updater: (draft: EmployeeIDCard) => EmployeeIDCard) => {
    const newDesign = updater(deepClone(designState));
    setDesignState(newDesign);
    pushHistoryState(newDesign);
  };

  // Card orientation configuration changer
  const handleOrientationChange = (orientation: LayoutOrientation) => {
    updateDesignStateInHistory((draft) => {
      draft.orientation = orientation;
      
      // Auto-reposition elements to fit bounds safely upon rotational layouts
      const oldSideW = orientation === 'portrait' ? 380 : 600;
      const oldSideH = orientation === 'portrait' ? 600 : 380;
      
      const updateCoords = (design: CardSideDesign) => {
        design.elements = design.elements.map(el => {
          // Keep shape layers within visual canvas center proportions
          let newX = Math.round((el.x / oldSideW) * (orientation === 'portrait' ? 380 : 600));
          let newY = Math.round((el.y / oldSideH) * (orientation === 'portrait' ? 600 : 380));
          return { ...el, x: newX, y: newY };
        });
      };
      
      updateCoords(draft.front);
      updateCoords(draft.back);
      return draft;
    });
  };

  // Card dimension preset selector
  const handleSizePresetChange = (preset: CardSizePreset) => {
    updateDesignStateInHistory((draft) => {
      draft.sizePreset = preset;
      if (preset === 'cr80') {
        draft.customWidthCm = 8.56;
        draft.customHeightCm = 5.4;
      } else if (preset === 'thai-company') {
        draft.customWidthCm = 9.5;
        draft.customHeightCm = 5.5;
      }
      return draft;
    });
  };

  const handleCustomSizeChange = (w: number, h: number) => {
    updateDesignStateInHistory((draft) => {
      draft.customWidthCm = w;
      draft.customHeightCm = h;
      return draft;
    });
  };

  // Apply complete pre-designed Template layout
  const handleSelectTemplate = (template: CardTemplate) => {
    updateDesignStateInHistory((draft) => {
      draft.themeColor = template.themeColor;
      draft.orientation = template.orientation;
      draft.front = deepClone(template.front);
      draft.back = deepClone(template.back);
      return draft;
    });
    setSelectedElementId(null);
  };

  // Core update function for selected element variables
  const handleUpdateElement = (id: string, updatedProps: Partial<CardElement>) => {
    updateDesignStateInHistory((draft) => {
      const designSide = activeSide === 'front' ? draft.front : draft.back;
      designSide.elements = designSide.elements.map((el) => {
        if (el.id === id) {
          return { ...el, ...updatedProps };
        }
        return el;
      });
      return draft;
    });
  };

  // Element creator Toolkit (Headers, body text, or rectangles/lines)
  const handleAddCustomElement = (type: 'text' | 'shape', subType?: string) => {
    updateDesignStateInHistory((draft) => {
      const designSide = activeSide === 'front' ? draft.front : draft.back;
      const nextZIndex = designSide.elements.length > 0 
        ? Math.max(...designSide.elements.map((el) => el.zIndex)) + 1 
        : 1;

      const newId = `${activeSide}-${type}-${Date.now()}`;
      let newElement: CardElement = {
        id: newId,
        type: type,
        name: type === 'text' ? `ข้อความเพิ่มเติม ${designSide.elements.length + 1}` : `รูปทรงตกแต่ง ${designSide.elements.length + 1}`,
        x: 50,
        y: 150,
        width: type === 'text' ? 200 : 100,
        height: type === 'text' ? 30 : 50,
        zIndex: nextZIndex,
        content: type === 'text' ? 'กรอกข้อความใหม่...' : '',
        isLocked: false
      };

      if (type === 'text') {
        newElement.fontSize = subType === 'heading' ? 24 : subType === 'sub-heading' ? 16 : 12;
        newElement.fontWeight = subType === 'heading' ? 'bold' : 'normal';
        newElement.color = '#111111';
        newElement.fontFamily = 'Inter';
        newElement.textAlign = 'center';
      } else if (type === 'shape') {
        newElement.backgroundColor = '#CBD5E1';
        newElement.borderColor = '#94A3B8';
        newElement.borderWidth = 1;
        newElement.borderRadius = subType === 'circle' ? 9999 : 4;
        
        if (subType === 'line') {
          newElement.height = 3;
          newElement.width = 180;
          newElement.backgroundColor = '#94A3B8';
          newElement.borderWidth = 0;
        }
      }

      designSide.elements.push(newElement);
      // Auto-select newly created element to speed up edits
      setSelectedElementId(newId);
      return draft;
    });
  };

  // Duplicate Element
  const handleDuplicateElement = (id: string) => {
    updateDesignStateInHistory((draft) => {
      const designSide = activeSide === 'front' ? draft.front : draft.back;
      const orig = designSide.elements.find((el) => el.id === id);
      if (!orig) return draft;

      const newId = `${activeSide}-${orig.type}-dup-${Date.now()}`;
      const nextZIndex = Math.max(...designSide.elements.map((el) => el.zIndex)) + 1;
      
      const copy: CardElement = {
        ...deepClone(orig),
        id: newId,
        name: `${orig.name} (คัดลอก)`,
        x: Math.min(300, orig.x + 20),
        y: Math.min(500, orig.y + 20),
        zIndex: nextZIndex
      };

      designSide.elements.push(copy);
      setSelectedElementId(newId);
      return draft;
    });
  };

  // Delete Element
  const handleDeleteElement = (id: string) => {
    updateDesignStateInHistory((draft) => {
      const designSide = activeSide === 'front' ? draft.front : draft.back;
      designSide.elements = designSide.elements.filter((el) => el.id !== id);
      setSelectedElementId(null);
      return draft;
    });
  };

  // Clear card back to clean minimal defaults
  const handleNewCardProject = () => {
    if (window.confirm('คุณต้องการล้างข้อมูลร่างและหน้างานทั้งหมดเพื่อสลับเป็นกระดาษเปล่าใช่หรือไม่?')) {
      const emptyDesign: EmployeeIDCard = {
        id: 'new-project',
        name: 'การออกแบบใหม่ที่ว่างเปล่า',
        sizePreset: 'thai-company',
        customWidthCm: 9.5,
        customHeightCm: 5.5,
        orientation: 'portrait',
        themeColor: '#0066FF',
        front: {
          backgroundColor: '#FFFFFF',
          elements: [
            // Standard photo frame is useful to keep as a start
            { id: 'f-avatar', type: 'employee_photo', name: 'รูปพนักงาน', x: 110, y: 150, width: 160, height: 160, content: '', borderRadius: 100, zIndex: 5 },
            { id: 'f-emp-name', type: 'text', name: 'ชื่อพนักงาน', x: 20, y: 350, width: 340, height: 35, content: 'แก้ไขรายชื่อที่นี่', color: '#0F172A', fontSize: 20, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
          ]
        },
        back: {
          backgroundColor: '#FFFFFF',
          elements: [
            { id: 'b-qrcode', type: 'qrcode', name: 'คิวอาร์ยันยัน', x: 130, y: 150, width: 120, height: 120, content: 'https://verify-id.corp.th', zIndex: 10 }
          ]
        }
      };
      setDesignState(emptyDesign);
      pushHistoryState(emptyDesign);
      setSelectedElementId(null);
    }
  };

  // Export current canvas frame to local PNG file (High DPI scale: 3 for crystal-clear output)
  const handleExportPngFile = () => {
    const cardNode = document.getElementById('designer-card-canvas');
    if (!cardNode) return;

    // Temporarily clear selection ring highlight outline during photo prints
    setSelectedElementId(null);

    // Run slightly deferred to let react paint out selection rings safely
    setTimeout(() => {
      html2canvas(cardNode, {
        scale: 3.5, // 350% scale for pristine high-end crispiness! (Print-Ready 300+ DPI)
        useCORS: true,
        allowTaint: true,
        backgroundColor: null
      }).then((canvas) => {
        const link = document.createElement('a');
        link.download = `${employeeData.employeeCode || 'ID_CARD'}_${activeSide}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      });
    }, 120);
  };

  // Export beautiful multi-page PDF documents
  const handleExportPdfDocument = (mode: 'single' | 'both' | 'front') => {
    const cardNode = document.getElementById('designer-card-canvas');
    if (!cardNode) return;

    const activeCardSize = CARD_SIZES.find(sz => sz.id === designState.sizePreset) || CARD_SIZES[0];
    const isLans = designState.orientation === 'landscape';
    
    // Page dimensions in mm
    const wMm = isLans ? activeCardSize.widthCm * 10 : activeCardSize.heightCm * 10;
    const hMm = isLans ? activeCardSize.heightCm * 10 : activeCardSize.widthCm * 10;

    setSelectedElementId(null);

    setTimeout(() => {
      // Create pdf document sized exactly to card dimensions in millimeters
      const pdf = new jsPDF({
        orientation: isLans ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [wMm, hMm]
      });

      html2canvas(cardNode, {
        scale: 4, // Exquisite high DPI print scale representation
        useCORS: true,
        backgroundColor: null
      }).then((canvas) => {
        const imgData = canvas.toDataURL('image/png');
        pdf.addImage(imgData, 'PNG', 0, 0, wMm, hMm);

        if (mode === 'both') {
          // Flip side to capture back visual design as a second page
          setActiveSide(activeSide === 'front' ? 'back' : 'front');
          
          setTimeout(() => {
            const nextNode = document.getElementById('designer-card-canvas');
            if (!nextNode) return;

            html2canvas(nextNode, {
              scale: 4,
              useCORS: true,
              backgroundColor: null
            }).then((nextCanvas) => {
              pdf.addPage([wMm, hMm], isLans ? 'landscape' : 'portrait');
              const nextImg = nextCanvas.toDataURL('image/png');
              pdf.addImage(nextImg, 'PNG', 0, 0, wMm, hMm);
              
              pdf.save(`Employee_Card_${employeeData.employeeCode || 'Print'}.pdf`);
              // Restore initial active side state
              setActiveSide(mode === 'both' ? 'front' : activeSide);
            });
          }, 300);
        } else {
          pdf.save(`Employee_Card_${employeeData.employeeCode || 'Print'}.pdf`);
        }
      });
    }, 150);
  };

  // Interactive Save / Load JSON templates locally (allows complete design preservation)
  const handleExportLocalJsonFile = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(designState, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href",     dataStr     );
    dlAnchorElem.setAttribute("download", `ID_Card_Template_${designState.themeColor.replace('#', '')}.json`);
    dlAnchorElem.click();
  };

  const handleImportLocalJsonFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const parsed = JSON.parse(evt.target?.result as string);
          if (parsed.front && parsed.back && parsed.orientation) {
            updateDesignStateInHistory(() => parsed);
            alert('โหลดโครงสร้างแม่แบบเรียบร้อยพร้อมใช้งานแล้ว!');
          } else {
            alert('ข้อมูลฟอร์แมตไฟล์เทมเพลตไม่ถูกต้อง');
          }
        } catch (err) {
          alert('ไม่สามารถอ่านไฟล์ได้');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  // Global background color update
  const handleUpdateCanvasBackground = (color: string) => {
    updateDesignStateInHistory((draft) => {
      if (activeSide === 'front') {
        draft.front.backgroundColor = color;
      } else {
        draft.back.backgroundColor = color;
      }
      return draft;
    });
  };

  const activeCardSize = CARD_SIZES.find(sz => sz.id === designState.sizePreset) || CARD_SIZES[0];

  return (
    <div className="flex flex-col h-screen text-slate-900 bg-slate-50 overflow-hidden select-none" id="applet-primary-root">
      
      {/* 1. TOP BAR ACCENT HEADER */}
      <header className="h-14 bg-blue-900 text-white px-5 border-b border-blue-800 flex items-center justify-between shadow-md shrink-0 select-none z-30">
        <div className="flex items-center gap-2.5">
          <div className="bg-white/10 p-1.5 rounded-lg border border-white/15">
            <CreditCard className="w-5 h-5 text-blue-300" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5 leading-none">
              เครื่องมือออกแบบบัตรพนักงานออนไลน์ <span className="text-[10px] bg-blue-550 border border-blue-400 text-white font-bold px-1.5 py-0.5 rounded">Pro V2026</span>
            </h1>
            <p className="text-[10px] text-blue-200 mt-1 select-none">
              ออกแบบบัตร 300 DPI, ตรวจสอบพิกเซล, ถ่ายรูปครอบตัด และจัดระบบพิมพ์เกลี่ยลง A4 แถวคู่สวยงาม
            </p>
          </div>
        </div>

        {/* Action button triggers */}
        <div className="flex items-center gap-2">
          {/* Snap stacks Undo/Redo */}
          <div className="flex items-center gap-1 border-r border-white/10 pr-3 mr-1">
            <button
              onClick={handleUndoAction}
              disabled={historyPointer <= 0}
              title="ย้อนกลับการทำ (Undo)"
              className="p-2 inline-flex items-center justify-center rounded-xl hover:bg-white/10 text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedoAction}
              disabled={historyPointer >= historyStack.length - 1}
              title="สลับไปด้านหน้า (Redo)"
              className="p-2 inline-flex items-center justify-center rounded-xl hover:bg-white/10 text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={() => setShowPrintPreview(true)}
              className="py-2 px-3.5 bg-blue-600 hover:bg-blue-500 font-bold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-sm"
              id="top-print-trigger-action"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>พิมพ์ลง A4</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. THREE-PANEL CANVAS WORKSPACE LAYOUT */}
      <div className="flex-1 flex overflow-hidden min-h-0 select-none">
        
        {/* Left Side: Layout presets / Form fields / Photo zoomers */}
        <Sidebar
          activeTemplateId={designState.themeColor}
          onSelectTemplate={handleSelectTemplate}
          employeeData={employeeData}
          onUpdateEmployee={(updates) => {
            setEmployeeData(prev => {
              const updated = { ...prev, ...updates };
              if (activeBatchIndex !== null) {
                setBatchRecords(prevBatch => {
                  const newBatch = [...prevBatch];
                  newBatch[activeBatchIndex] = updated;
                  return newBatch;
                });
              }
              return updated;
            });
          }}
          orientation={designState.orientation}
          onChangeOrientation={handleOrientationChange}
          sizePreset={designState.sizePreset}
          onChangeSizePreset={handleSizePresetChange}
          customSize={{ 
            widthCm: designState.customWidthCm || 9.5, 
            heightCm: designState.customHeightCm || 5.5 
          }}
          onChangeCustomSize={handleCustomSizeChange}
          onAddCustomElement={handleAddCustomElement}
          onUploadBatch={(records, action) => {
            setBatchRecords(records);
            if (records.length === 0) {
              setActiveBatchIndex(null);
            } else if (action === 'append') {
              const targetIdx = records.length - 1;
              setEmployeeData(records[targetIdx]);
              setActiveBatchIndex(targetIdx);
            } else if (action === 'append_bulk') {
              const targetIdx = records.length - 10;
              const idx = targetIdx >= 0 ? targetIdx : 0;
              setEmployeeData(records[idx]);
              setActiveBatchIndex(idx);
            } else if (action === 'delete') {
              setActiveBatchIndex(prevIdx => {
                if (prevIdx === null) return null;
                if (prevIdx >= records.length) {
                  const newIdx = records.length - 1;
                  setEmployeeData(records[newIdx]);
                  return newIdx;
                }
                setEmployeeData(records[prevIdx]);
                return prevIdx;
              });
            } else if (action === 'load') {
              setEmployeeData(records[0]);
              setActiveBatchIndex(0);
            }
          }}
          batchRecords={batchRecords}
          onSelectBatchRecord={(rec) => {
            setEmployeeData(rec);
            const idx = batchRecords.findIndex(r => r.id === rec.id);
            setActiveBatchIndex(idx !== -1 ? idx : null);
          }}
          activeBatchIndex={activeBatchIndex}
        />

        {/* Center: Interactive canvas draft layout */}
        <Canvas
          frontDesign={designState.front}
          backDesign={designState.back}
          activeSide={activeSide}
          onChangeActiveSide={setActiveSide}
          selectedElementId={selectedElementId}
          onSelectElement={setSelectedElementId}
          onUpdateElement={handleUpdateElement}
          orientation={designState.orientation}
          cardSize={activeCardSize}
          employeeData={employeeData}
        />

        {/* Right Side: Specific layer formatting (font selections, colors, orders, exports) */}
        <PropertiesPanel
          selectedElementId={selectedElementId}
          activeSide={activeSide}
          frontDesign={designState.front}
          backDesign={designState.back}
          onUpdateElement={handleUpdateElement}
          onDeleteElement={handleDeleteElement}
          onDuplicateElement={handleDuplicateElement}
          canvasBackgroundColor={activeSide === 'front' ? designState.front.backgroundColor : designState.back.backgroundColor}
          onUpdateCanvasBackground={handleUpdateCanvasBackground}
          onNewCard={handleNewCardProject}
          onSaveTemplate={handleExportLocalJsonFile}
          onLoadTemplate={handleImportLocalJsonFile}
          onExportPng={handleExportPngFile}
          onExportPdf={handleExportPdfDocument}
          onPrintA4={() => setShowPrintPreview(true)}
        />
      </div>

      {/* 3. PRINT PREVIEW PANEL OVERLAY MODAL */}
      {showPrintPreview && (
        <PrintPreview
          design={designState}
          employeeData={employeeData}
          batchRecords={batchRecords}
          onClose={() => setShowPrintPreview(false)}
          cardSize={activeCardSize}
        />
      )}

      {/* Footer safe badges */}
      <footer className="h-6 bg-slate-800 text-slate-400 px-4 text-[9.5px] font-mono flex items-center justify-between shrink-0 select-none z-20">
        <div>COORDINATES: WORKSPACE_STABLE_300_DPI_READY</div>
        <div className="flex items-center gap-1">
          <span>Crafted with</span>
          <Heart className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
          <span>for Thai Enterprise ID solutions</span>
        </div>
      </footer>

    </div>
  );
}
