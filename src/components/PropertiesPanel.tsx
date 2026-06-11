/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  BringToFront, 
  SendToBack, 
  Copy, 
  Trash2, 
  Type, 
  Sliders, 
  Palette, 
  Grid, 
  Printer, 
  FileDown, 
  Plus, 
  HelpCircle,
  Hash,
  Unlock,
  Lock,
  Download,
  FileText,
  Layers,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { CardElement, CardSideDesign, CardSizePreset, EmployeeIDCard, EmployeeData } from '../types';

interface PropertiesPanelProps {
  selectedElementId: string | null;
  activeSide: 'front' | 'back';
  frontDesign: CardSideDesign;
  backDesign: CardSideDesign;
  onUpdateElement: (id: string, updated: Partial<CardElement>) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  canvasBackgroundColor: string;
  onUpdateCanvasBackground: (color: string) => void;
  
  // High-level triggers
  onNewCard: () => void;
  onSaveTemplate: () => void;
  onLoadTemplate: () => void;
  onExportPng: () => void;
  onExportPdf: (mode: 'single' | 'both' | 'front') => void;
  onPrintA4: () => void;
}

const COMMON_THAI_FONTS = [
  { value: 'Inter', label: 'Inter' },
  { value: 'Sarabun', label: 'สารบรรณ (Sarabun)' },
  { value: 'Kanit', label: 'คณิต (Kanit)' },
  { value: 'Mitr', label: 'มิตร (Mitr)' },
  { value: 'Chakra Petch', label: 'อักขระเพชร' },
  { value: 'monospace', label: 'โค้ดพิมพ์ (Monospace)' }
];

const PRESET_THEME_COLORS = [
  '#0066FF', // Modern Blue
  '#334155', // Graphite
  '#111111', // Minimal
  '#1E3A8A', // Thai Royal Navy
  '#D97706', // Safety Orange
  '#7C3AED', // School Purple
  '#10B981', // Forest Green
  '#EF4444', // Warning Red
];

export default function PropertiesPanel({
  selectedElementId,
  activeSide,
  frontDesign,
  backDesign,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  canvasBackgroundColor,
  onUpdateCanvasBackground,
  onNewCard,
  onSaveTemplate,
  onLoadTemplate,
  onExportPng,
  onExportPdf,
  onPrintA4
}: PropertiesPanelProps) {
  const currentDesign = activeSide === 'front' ? frontDesign : backDesign;
  const elements = currentDesign.elements;
  const selectedElement = elements.find((el) => el.id === selectedElementId);

  // Re-depth layers (zIndex adjusters)
  const handleLayerOrder = (direction: 'front' | 'back' | 'forward' | 'backward') => {
    if (!selectedElement) return;
    const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
    const index = sorted.findIndex((el) => el.id === selectedElement.id);
    if (index === -1) return;

    let newZ = selectedElement.zIndex;
    if (direction === 'front') {
      newZ = Math.max(...elements.map((el) => el.zIndex)) + 1;
    } else if (direction === 'back') {
      newZ = Math.min(...elements.map((el) => el.zIndex)) - 1;
    } else if (direction === 'forward') {
      if (index < sorted.length - 1) {
        // Swap with element above
        const nextEl = sorted[index + 1];
        onUpdateElement(nextEl.id, { zIndex: selectedElement.zIndex });
        newZ = nextEl.zIndex;
      }
    } else if (direction === 'backward') {
      if (index > 0) {
        // Swap with element below
        const prevEl = sorted[index - 1];
        onUpdateElement(prevEl.id, { zIndex: selectedElement.zIndex });
        newZ = prevEl.zIndex;
      }
    }

    onUpdateElement(selectedElement.id, { zIndex: newZ });
  };

  return (
    <div className="w-80 shrink-0 bg-white border-l border-slate-200 h-full flex flex-col select-none" id="designer-properties-panel">
      {/* Scrollable Container */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5" id="properties-scrollable">
        
        {/* SCENARIO A: SELECTED ELEMENT INSPECTOR */}
        {selectedElement ? (
          <div className="space-y-4" id="inspector-element">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-blue-600 animate-pulse" />
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest">คุณสมบัติองค์ประกอบ</h4>
              </div>
              <button
                onClick={() => onUpdateElement(selectedElement.id, { isLocked: !selectedElement.isLocked })}
                className={`p-1 rounded cursor-pointer transition-colors ${
                  selectedElement.isLocked ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-slate-600'
                }`}
                title={selectedElement.isLocked ? 'ปลดล็อคเลเยอร์' : 'ล็อคเลเยอร์นี้'}
              >
                {selectedElement.isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              </button>
            </div>

            {/* Display editable properties based on active element type */}
            <div className="space-y-3.5">
              
              {/* Common Label & Identity */}
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">ชื่อเลเยอร์ชิ้นงาน</label>
                <input
                  type="text"
                  value={selectedElement.name}
                  onChange={(e) => onUpdateElement(selectedElement.id, { name: e.target.value })}
                  className="w-full text-xs py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 outline-none"
                />
              </div>

              {/* Editable Content value (for customizable text layers and shapes) */}
              {selectedElement.type === 'text' && (
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">แก้ไขข้อความภายใน</label>
                  <textarea
                    rows={3}
                    value={selectedElement.content}
                    onChange={(e) => onUpdateElement(selectedElement.id, { content: e.target.value })}
                    placeholder="กรอกข้อความที่ท่านต้องการจัดวาง"
                    className="w-full text-xs py-2 px-2.5 border border-slate-250 rounded-lg bg-white focus:ring-1 focus:ring-blue-500 outline-none leading-relaxed resize-none"
                  />
                </div>
              )}

              {/* Typography controls */}
              {selectedElement.type === 'text' && (
                <div className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-150">
                  <h5 className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Type className="w-3.5 h-3.5 text-blue-600" /> รูปแบบตัวอักษร
                  </h5>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-500">รูปแบบฟอนต์ (Font Family)</label>
                    <select
                      value={selectedElement.fontFamily || 'Inter'}
                      onChange={(e) => onUpdateElement(selectedElement.id, { fontFamily: e.target.value })}
                      className="w-full text-xs py-1.5 px-2 bg-white border rounded outline-none"
                    >
                      {COMMON_THAI_FONTS.map((fn) => (
                        <option key={fn.value} value={fn.value}>
                          {fn.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500">ขนาดฟอนต์ ({selectedElement.fontSize}px)</label>
                      <input
                        type="number"
                        value={selectedElement.fontSize || 12}
                        onChange={(e) => onUpdateElement(selectedElement.id, { fontSize: parseInt(e.target.value) || 10 })}
                        className="w-full text-xs py-1 px-2 border rounded bg-white text-center"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500">การเยื้องจัดแนว</label>
                      <div className="grid grid-cols-3 gap-0.5 border rounded overflow-hidden">
                        {['left', 'center', 'right'].map((align) => (
                          <button
                            key={align}
                            onClick={() => onUpdateElement(selectedElement.id, { textAlign: align as any })}
                            className={`py-1 text-xs cursor-pointer ${
                              selectedElement.textAlign === align ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-150'
                            }`}
                          >
                            {align[0].toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onUpdateElement(selectedElement.id, { fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold' })}
                      className={`py-1 px-2 text-xs border rounded cursor-pointer transition-colors ${
                        selectedElement.fontWeight === 'bold' ? 'bg-blue-600 text-white font-bold' : 'bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      ตัวหนา (B)
                    </button>
                    <button
                      onClick={() => onUpdateElement(selectedElement.id, { fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic' })}
                      className={`py-1 px-2 text-xs border rounded cursor-pointer transition-colors ${
                        selectedElement.fontStyle === 'italic' ? 'bg-blue-600 text-white italic' : 'bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      ตัวเอียง (I)
                    </button>
                  </div>
                </div>
              )}

              {/* Color configuration section */}
              {selectedElement.type !== 'barcode' && selectedElement.type !== 'qrcode' && (
                <div className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-150">
                  <h5 className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Palette className="w-3.5 h-3.5 text-blue-600" /> ชุดสีองค์ประกอบ
                  </h5>

                  {selectedElement.type === 'text' && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] text-slate-500">สีข้อความ (Text Color)</label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={selectedElement.color || '#000000'}
                          onChange={(e) => onUpdateElement(selectedElement.id, { color: e.target.value })}
                          className="w-8 h-8 rounded border cursor-pointer outline-none shrink-0"
                        />
                        <input
                          type="text"
                          value={selectedElement.color || '#000000'}
                          onChange={(e) => onUpdateElement(selectedElement.id, { color: e.target.value })}
                          className="flex-1 text-xs px-2 border rounded bg-white font-mono uppercase"
                        />
                      </div>
                    </div>
                  )}

                  {selectedElement.type === 'shape' && (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-slate-500">สีพื้นหลัง (Shape Fill)</label>
                        <div className="flex gap-2">
                          <input
                            type="color"
                            value={selectedElement.backgroundColor || '#000000'}
                            onChange={(e) => onUpdateElement(selectedElement.id, { backgroundColor: e.target.value })}
                            className="w-8 h-8 rounded border cursor-pointer outline-none shrink-0"
                          />
                          <input
                            type="text"
                            value={selectedElement.backgroundColor || '#000000'}
                            onChange={(e) => onUpdateElement(selectedElement.id, { backgroundColor: e.target.value })}
                            className="flex-1 text-xs px-2 border rounded bg-white font-mono uppercase"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] text-slate-500">สีขอบภายนอก (Shape Border)</label>
                        <div className="flex gap-2">
                          <input
                            type="color"
                            value={selectedElement.borderColor || '#000000'}
                            onChange={(e) => onUpdateElement(selectedElement.id, { borderColor: e.target.value })}
                            className="w-8 h-8 rounded border cursor-pointer outline-none shrink-0"
                          />
                          <input
                            type="text"
                            value={selectedElement.borderColor || '#000000'}
                            onChange={(e) => onUpdateElement(selectedElement.id, { borderColor: e.target.value })}
                            className="flex-1 text-xs px-2 border rounded bg-white font-mono uppercase"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500">ขอบมน ({selectedElement.borderRadius || 0}px)</label>
                          <input
                            type="number"
                            value={selectedElement.borderRadius || 0}
                            onChange={(e) => onUpdateElement(selectedElement.id, { borderRadius: parseInt(e.target.value) || 0 })}
                            className="w-full text-xs py-1 px-2 border rounded text-center bg-white"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">ความจากขอบ ({selectedElement.borderWidth || 0}px)</label>
                          <input
                            type="number"
                            value={selectedElement.borderWidth || 0}
                            onChange={(e) => onUpdateElement(selectedElement.id, { borderWidth: parseInt(e.target.value) || 0 })}
                            className="w-full text-xs py-1 px-2 border rounded text-center bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Sizing & Position detailed controls */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-150 space-y-2">
                <h5 className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                  <Palette className="w-3.5 h-3.5 text-blue-600" /> ขนาดและตำแหน่งพิกเซล (X / Y)
                </h5>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[9px] text-slate-500">ความกว้าง (Width) px</label>
                    <input
                      type="number"
                      value={selectedElement.width}
                      onChange={(e) => onUpdateElement(selectedElement.id, { width: parseInt(e.target.value) || 20 })}
                      className="w-full text-xs py-1 px-2 bg-white border rounded text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-500">ความสูง (Height) px</label>
                    <input
                      type="number"
                      value={selectedElement.height}
                      onChange={(e) => onUpdateElement(selectedElement.id, { height: parseInt(e.target.value) || 15 })}
                      className="w-full text-xs py-1 px-2 bg-white border rounded text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-500">แนวตั้งพิกัด (X Offset)</label>
                    <input
                      type="number"
                      value={selectedElement.x}
                      onChange={(e) => onUpdateElement(selectedElement.id, { x: parseInt(e.target.value) || 0 })}
                      className="w-full text-xs py-1 px-2 bg-white border rounded text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-500">แนวนอนพิกัด (Y Offset)</label>
                    <input
                      type="number"
                      value={selectedElement.y}
                      onChange={(e) => onUpdateElement(selectedElement.id, { y: parseInt(e.target.value) || 0 })}
                      className="w-full text-xs py-1 px-2 bg-white border rounded text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Layer depth arrangement buttons */}
              <div className="space-y-2 pt-3 border-t border-slate-150">
                <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                  <Layers className="w-3 h-3 text-slate-500" /> ลำดับซ้อนเลเยอร์ (Z-INDEX)
                </label>
                <div className="grid grid-cols-4 gap-1">
                  <button
                    onClick={() => handleLayerOrder('front')}
                    className="py-1 px-1.5 text-[10px] border rounded bg-white hover:bg-slate-100 flex flex-col items-center gap-0.5 cursor-pointer text-slate-600"
                    title="เลื่อนขึ้นหน้าสุด"
                  >
                    <BringToFront className="w-4 h-4 text-slate-500" />
                    <span>หน้าสุด</span>
                  </button>
                  <button
                    onClick={() => handleLayerOrder('back')}
                    className="py-1 px-1.5 text-[10px] border rounded bg-white hover:bg-slate-100 flex flex-col items-center gap-0.5 cursor-pointer text-slate-600"
                    title="เลื่อนไปหลังสุด"
                  >
                    <SendToBack className="w-4 h-4 text-slate-500" />
                    <span>หลังสุด</span>
                  </button>
                  <button
                    onClick={() => handleLayerOrder('forward')}
                    className="py-1 px-1.5 text-[10px] border rounded bg-white hover:bg-slate-100 flex flex-col items-center gap-0.5 cursor-pointer text-slate-600"
                  >
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                    <span>ขึ้น 1 ชั้น</span>
                  </button>
                  <button
                    onClick={() => handleLayerOrder('backward')}
                    className="py-1 px-1.5 text-[10px] border rounded bg-white hover:bg-slate-100 flex flex-col items-center gap-0.5 cursor-pointer text-slate-600"
                  >
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                    <span>ลง 1 ชั้น</span>
                  </button>
                </div>
              </div>

              {/* Action utilities (Delete, Duplicate) */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-150">
                <button
                  type="button"
                  onClick={() => onDuplicateElement(selectedElement.id)}
                  className="py-2 px-3 hover:bg-blue-50 text-blue-700 bg-white border border-blue-200 font-bold text-xs rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> คัดลอกเลเยอร์
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteElement(selectedElement.id)}
                  className="py-2 px-3 bg-red-50 hover:bg-red-100 text-red-650 font-bold text-xs rounded-xl border border-red-200 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> ลบงานทิ้ง
                </button>
              </div>

            </div>
          </div>
        ) : (
          /* SCENARIO B: GLOBAL WORKSPACE SETTINGS */
          <div className="space-y-5" id="inspector-canvas-global">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <palette className="w-4 h-4 text-blue-600" />
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest">การจัดการบัตรโดยรวม</h4>
            </div>

            {/* Global Card Background color config */}
            <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-150">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">สีพื้นหลังของบัตรด้านนี้</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={canvasBackgroundColor}
                  onChange={(e) => onUpdateCanvasBackground(e.target.value)}
                  className="w-8 h-8 rounded border cursor-pointer outline-none shrink-0"
                />
                <input
                  type="text"
                  value={canvasBackgroundColor}
                  onChange={(e) => onUpdateCanvasBackground(e.target.value)}
                  className="flex-1 text-xs px-2 border rounded bg-white font-mono uppercase"
                />
              </div>

              {/* Quick Preset Colors Palette */}
              <div className="space-y-1.5 mt-2.5">
                <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wide">จานสีแม่แบบแนะนำ</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {PRESET_THEME_COLORS.map((col) => (
                    <button
                      key={col}
                      onClick={() => onUpdateCanvasBackground(col)}
                      className="w-full h-6 rounded-md border border-slate-200 shadow-sm transition-transform hover:scale-105 cursor-pointer"
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Template State actions: New, Save, Load */}
            <div className="space-y-2.5 pt-3 border-t border-slate-150">
              <h4 className="text-xs font-bold text-slate-800 tracking-wider uppercase">การบันทึกโปรเจกต์</h4>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={onNewCard}
                  className="w-full py-2.5 px-3 bg-slate-105 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm border border-slate-200"
                >
                  <Plus className="w-4 h-4 text-slate-500" />
                  <span>เริ่มการกรอกบัตรใหม่ (New Card)</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveTemplate}
                  className="w-full py-2.5 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>เก็บลงเครื่อง (Save Template)</span>
                </button>
                <button
                  type="button"
                  onClick={onLoadTemplate}
                  className="w-full py-2.5 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm border border-slate-200"
                >
                  <FileDown className="w-4 h-4 text-slate-500" />
                  <span>โหลดเทมเพลต (Load Template)</span>
                </button>
              </div>
            </div>

            {/* PRIMARY EXPORT DECK */}
            <div className="space-y-2.5 pt-3 border-t border-slate-150">
              <h4 className="text-xs font-bold text-slate-800 tracking-wider uppercase">พิมพ์และการส่งออก (DPI 300)</h4>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onPrintA4}
                  className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-100 flex items-center justify-center gap-2 cursor-pointer"
                  id="btn-print-a4-trigger"
                >
                  <Printer className="w-4 h-4" />
                  <span>จัดพิมพ์ลงกระดาษ A4 หน้า-หลัง</span>
                </button>
                
                <button
                  type="button"
                  onClick={onExportPng}
                  className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  id="btn-batch-png-export"
                >
                  <Download className="w-4 h-4" />
                  <span>ส่งออกไฟล์ภาพบัตร (PNG/JPG)</span>
                </button>

                <div className="pt-1.5 flex flex-col gap-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-150">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">ส่งออก PDF</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onExportPdf('both')}
                      className="py-1.5 px-1 bg-white hover:bg-slate-105 text-slate-700 font-medium text-[10px] rounded border text-center cursor-pointer truncate"
                    >
                      หน้า+หลังคู่กัน
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportPdf('single')}
                      className="py-1.5 px-1 bg-white hover:bg-slate-105 text-slate-700 font-medium text-[10px] rounded border text-center cursor-pointer truncate"
                    >
                      เฉพาะหน้าเดียว
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Offline notification status */}
            <div className="bg-slate-50 leading-snug p-3 rounded-xl text-[10.5px] border text-slate-500 space-y-1">
              <p className="font-bold text-slate-705">ℹ️ ระบบบันทึกอัตโนมัติ (Auto-Save)</p>
              <p className="text-[10px]">โปรแกรมจะเก็บบันทึกเค้าโครงและข้อมูลล่าสุดไว้ในเว็บบราวเซอร์ของคุณเสมอโดยอัตโนมัติเพื่อไม่ให้ผลงานระเหยสูญหาย</p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
