/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { 
  ZoomIn, 
  ZoomOut, 
  Grid, 
  FlipHorizontal, 
  Unlock, 
  Lock, 
  Eye, 
  Square,
  Sparkles,
  RefreshCw,
  Compass,
  Move,
  Maximize,
  User
} from 'lucide-react';
import { CardElement, CardSideDesign, EmployeeData, LayoutOrientation, CardSize } from '../types';
import { generateBarcodeSvg, generateQrCodeSvg } from '../utils';

interface CanvasProps {
  frontDesign: CardSideDesign;
  backDesign: CardSideDesign;
  activeSide: 'front' | 'back';
  onChangeActiveSide: (side: 'front' | 'back') => void;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, updated: Partial<CardElement>) => void;
  orientation: LayoutOrientation;
  cardSize: CardSize;
  employeeData: EmployeeData;
}

export default function Canvas({
  frontDesign,
  backDesign,
  activeSide,
  onChangeActiveSide,
  selectedElementId,
  onSelectElement,
  onUpdateElement,
  orientation,
  cardSize,
  employeeData
}: CanvasProps) {
  const [zoom, setZoom] = useState<number>(100);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showRulers, setShowRulers] = useState<boolean>(true);
  const [showSnapGuides, setShowSnapGuides] = useState<boolean>(false);
  const [activeGuideX, setActiveGuideX] = useState<number | null>(null);
  const [activeGuideY, setActiveGuideY] = useState<number | null>(null);

  // Dragging and resizing engine records
  const canvasAreaRef = useRef<HTMLDivElement>(null);
  const cardContainerRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    isDragging: boolean;
    startX: number;
    startY: number;
    elemStartX: number;
    elemStartY: number;
  } | null>(null);

  const [resizeState, setResizeState] = useState<{
    id: string;
    direction: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
    isResizing: boolean;
    startX: number;
    startY: number;
    elemStartX: number;
    elemStartY: number;
    elemStartW: number;
    elemStartH: number;
  } | null>(null);

  // Active designer card dimensions
  const cardWidth = orientation === 'portrait' ? cardSize.heightPx : cardSize.widthPx;
  const cardHeight = orientation === 'portrait' ? cardSize.widthPx : cardSize.heightPx;

  // Active side layer design list
  const currentDesign = activeSide === 'front' ? frontDesign : backDesign;
  const elements = currentDesign.elements;

  // Render employee photo with zoom, rotate, offsets
  const parseCropMetadata = (metadata?: string) => {
    if (!metadata) return { scale: 1, rotate: 0, x: 0, y: 0 };
    const parts = metadata.split('_');
    if (parts.length < 4) return { scale: 1, rotate: 0, x: 0, y: 0 };
    return {
      scale: (parseFloat(parts[0]) || 100) / 100,
      rotate: parseFloat(parts[1]) || 0,
      x: parseFloat(parts[2]) || 0,
      y: parseFloat(parts[3]) || 0
    };
  };

  const cropTransform = parseCropMetadata(employeeData.startDate);

  // Sort elements by zIndex to render properly
  const sortedElements = [...elements].sort((a, b) => a.zIndex - b.zIndex);

  // Snap boundary values (snaps center lines and edge lines within 6 pixels)
  const SNAP_THRESHOLD = 7;

  // Handle Layer Selection and Pointer Down
  const handleElementPointerDown = (e: React.PointerEvent, el: CardElement) => {
    if (el.isLocked) return;
    e.stopPropagation();
    onSelectElement(el.id);

    setDragState({
      id: el.id,
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      elemStartX: el.x,
      elemStartY: el.y
    });
  };

  // Handle Resizing Trigger Down
  const handleResizePointerDown = (
    e: React.PointerEvent, 
    el: CardElement, 
    dir: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setResizeState({
      id: el.id,
      direction: dir,
      isResizing: true,
      startX: e.clientX,
      startY: e.clientY,
      elemStartX: el.x,
      elemStartY: el.y,
      elemStartW: el.width,
      elemStartH: el.height
    });
  };

  // Global Pointer Movements Monitor (Coordinates drag and resize calculations safely)
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      // 1. SCENARIO A: DRAGGING LAYER
      if (dragState && dragState.isDragging) {
        const el = elements.find(item => item.id === dragState.id);
        if (!el) return;

        // Apply scale division so drag speed matches zoom levels properly
        const zoomScale = zoom / 100;
        let deltaX = (e.clientX - dragState.startX) / zoomScale;
        let deltaY = (e.clientY - dragState.startY) / zoomScale;

        let newX = Math.round(dragState.elemStartX + deltaX);
        let newY = Math.round(dragState.elemStartY + deltaY);

        // Snap Guidelines Processing (Align coordinates neatly)
        let isSnappedX = false;
        let isSnappedY = false;

        // Visual lines markers coordinates
        const cardCenterX = cardWidth / 2;
        const cardCenterY = cardHeight / 2;

        // Check center vertical axis snap
        const elementCenterX = newX + el.width / 2;
        if (Math.abs(elementCenterX - cardCenterX) < SNAP_THRESHOLD) {
          newX = cardCenterX - el.width / 2;
          isSnappedX = true;
          setActiveGuideX(cardCenterX);
        }

        // Check center horizontal axis snap
        const elementCenterY = newY + el.height / 2;
        if (Math.abs(elementCenterY - cardCenterY) < SNAP_THRESHOLD) {
          newY = cardCenterY - el.height / 2;
          isSnappedY = true;
          setActiveGuideY(cardCenterY);
        }

        // Check left canvas snap
        if (Math.abs(newX) < SNAP_THRESHOLD) {
          newX = 0;
          isSnappedX = true;
          setActiveGuideX(0);
        }

        // Check right canvas snap
        if (Math.abs((newX + el.width) - cardWidth) < SNAP_THRESHOLD) {
          newX = cardWidth - el.width;
          isSnappedX = true;
          setActiveGuideX(cardWidth);
        }

        // Check top canvas snap
        if (Math.abs(newY) < SNAP_THRESHOLD) {
          newY = 0;
          isSnappedY = true;
          setActiveGuideY(0);
        }

        // Check bottom canvas snap
        if (Math.abs((newY + el.height) - cardHeight) < SNAP_THRESHOLD) {
          newY = cardHeight - el.height;
          isSnappedY = true;
          setActiveGuideY(cardHeight);
        }

        // Clear snap guidelines if not active
        if (!isSnappedX) setActiveGuideX(null);
        if (!isSnappedY) setActiveGuideY(null);
        setShowSnapGuides(isSnappedX || isSnappedY);

        onUpdateElement(dragState.id, { x: newX, y: newY });
      }

      // 2. SCENARIO B: RESIZING LAYER
      if (resizeState && resizeState.isResizing) {
        const el = elements.find(item => item.id === resizeState.id);
        if (!el) return;

        const zoomScale = zoom / 100;
        const deltaX = (e.clientX - resizeState.startX) / zoomScale;
        const deltaY = (e.clientY - resizeState.startY) / zoomScale;

        let newX = el.x;
        let newY = el.y;
        let newW = el.width;
        let newH = el.height;

        const dir = resizeState.direction;

        // Width adjustments
        if (dir.includes('e')) {
          newW = Math.round(resizeState.elemStartW + deltaX);
        } else if (dir.includes('w')) {
          const possibleW = Math.round(resizeState.elemStartW - deltaX);
          if (possibleW > 15) {
            newW = possibleW;
            newX = Math.round(resizeState.elemStartX + deltaX);
          }
        }

        // Height adjustments
        if (dir.includes('s')) {
          newH = Math.round(resizeState.elemStartH + deltaY);
        } else if (dir.includes('n')) {
          const possibleH = Math.round(resizeState.elemStartH - deltaY);
          if (possibleH > 15) {
            newH = possibleH;
            newY = Math.round(resizeState.elemStartY + deltaY);
          }
        }

        // Cap minimum limits
        newW = Math.max(20, newW);
        newH = Math.max(15, newH);

        onUpdateElement(resizeState.id, {
          x: newX,
          y: newY,
          width: newW,
          height: newH
        });
      }
    };

    const handlePointerUp = () => {
      setDragState(null);
      setResizeState(null);
      setShowSnapGuides(false);
      setActiveGuideX(null);
      setActiveGuideY(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragState, resizeState, elements, zoom, cardWidth, cardHeight]);

  return (
    <div className="flex-1 bg-slate-100 flex flex-col relative overflow-hidden" id="canvas-designer-pane">
      
      {/* Top action controls of design workspace */}
      <div className="h-14 border-b border-slate-200 bg-white px-5 flex items-center justify-between shrink-0 select-none" id="canvas-toolbar">
        {/* Active view select buttons */}
        <div className="flex items-center gap-2" id="canvas-actions-left">
          <button
            onClick={() => onChangeActiveSide('front')}
            className={`py-1.5 px-3.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
              activeSide === 'front'
                ? 'bg-blue-600 text-white shadow shadow-blue-200'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            ด้านหน้า (FRONT SIDE)
          </button>
          <button
            onClick={() => onChangeActiveSide('back')}
            className={`py-1.5 px-3.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
              activeSide === 'back'
                ? 'bg-blue-600 text-white shadow shadow-blue-200'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            ด้านหลัง (BACK SIDE)
          </button>
        </div>

        {/* Visibility grids, guides, rulers triggers */}
        <div className="flex items-center gap-3" id="canvas-actions-right">
          
          {/* Snap guides helper indicators */}
          <div className="flex items-center gap-1 border-r border-slate-200 pr-3 text-slate-400">
            <button
              onClick={() => setShowGrid(!showGrid)}
              title="แสดงเส้นตารางพิกเซล"
              className={`p-1.5 rounded hover:bg-slate-100 cursor-pointer ${showGrid ? 'text-blue-600' : 'text-slate-400'}`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowRulers(!showRulers)}
              title="แสดงไม้บรรทัดวัดผล"
              className={`p-1.5 rounded hover:bg-slate-100 cursor-pointer font-bold ${showRulers ? 'text-blue-600' : 'text-slate-400'}`}
            >
              <span className="text-[10px] leading-none select-none">mm</span>
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setZoom(Math.max(25, zoom - 25))}
              disabled={zoom <= 25}
              className="p-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 rounded-lg cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono font-bold text-slate-600 min-w-[36px] text-center">{zoom}%</span>
            <button
              onClick={() => setZoom(Math.min(400, zoom + 25))}
              disabled={zoom >= 400}
              className="p-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 rounded-lg cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main interactive design space (Rulers and zoom card display) */}
      <div 
        ref={canvasAreaRef}
        onClick={() => onSelectElement(null)}
        className="flex-1 overflow-auto flex items-center justify-center p-8 select-none bg-slate-150 relative min-w-0"
        id="canvas-interactive-wrapper"
      >
        
        {/* WOODEN / PROFESSIONAL RULERS WORKSPACE */}
        {showRulers && (
          <>
            {/* Top horizontal ruler */}
            <div 
              className="absolute top-0 left-8 right-0 h-4 bg-white border-b border-slate-200 flex items-end font-mono text-[8px] text-slate-400 select-none overflow-hidden" 
              style={{ paddingLeft: '20px' }}
            >
              {Array.from({ length: Math.ceil(cardWidth / 10) }).map((_, i) => {
                const mm = i * 10;
                const isMajor = mm % 50 === 0;
                return (
                  <div 
                    key={`ruler-h-${mm}`} 
                    className="shrink-0 flex flex-col justify-end items-center border-l border-slate-250"
                    style={{ 
                      width: `${10 * (zoom/100)}px`, 
                      height: isMajor ? '16px' : '8px',
                      transform: 'translateX(-50%)'
                    }}
                  >
                    {isMajor && <span className="mb-0.5 leading-none">{mm}</span>}
                  </div>
                );
              })}
            </div>

            {/* Left vertical ruler */}
            <div 
              className="absolute top-4 left-0 bottom-0 w-4 bg-white border-r border-slate-200 flex flex-col items-end font-mono text-[8px] text-slate-400 select-none overflow-hidden"
              style={{ paddingTop: '20px' }}
            >
              {Array.from({ length: Math.ceil(cardHeight / 10) }).map((_, i) => {
                const mm = i * 10;
                const isMajor = mm % 50 === 0;
                return (
                  <div 
                    key={`ruler-v-${mm}`} 
                    className="shrink-0 flex items-center justify-end border-t border-slate-250 w-full"
                    style={{ 
                      height: `${10 * (zoom/100)}px`, 
                      borderT: isMajor ? '1px solid #CBD5E1' : '1px solid #E2E8F0',
                    }}
                  >
                    {isMajor && <span className="mr-0.5 scale-90 leading-none">{mm}</span>}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Real-time snapping guide overlay line layer */}
        {showSnapGuides && (
          <div className="absolute inset-0 pointer-events-none z-40">
            {activeGuideX !== null && (
              <div 
                className="absolute top-0 bottom-0 border-l border-dashed border-pink-500" 
                style={{ left: `${activeGuideX}px` }} // dynamic layout positioning relative to card bounds
              />
            )}
            {activeGuideY !== null && (
              <div 
                className="absolute left-0 right-0 border-t border-dashed border-pink-500" 
                style={{ top: `${activeGuideY}px` }}
              />
            )}
          </div>
        )}

        {/* ZOOM CONTAINER Wrapper */}
        <div 
          className="relative transition-all duration-100 ease-out flex items-center justify-center.5 scrollbar-none shrink-0"
          style={{ transform: `scale(${zoom / 100})` }}
          id="canvas-zoom-container"
        >
          {/* Card Frame Canvas with Beautiful Shadow */}
          <div
            ref={cardContainerRef}
            id="designer-card-canvas"
            className="relative bg-white select-none rounded-[14px] overflow-hidden shadow-2xl transition-all duration-300 border border-slate-350"
            style={{
              width: `${cardWidth}px`,
              height: `${cardHeight}px`,
              backgroundColor: currentDesign.backgroundColor,
            }}
          >
            {/* GRIDLINE TICK BLOCKS */}
            {showGrid && (
              <div 
                className="absolute inset-0 pointer-events-none opacity-25 z-0"
                style={{
                  backgroundImage: 'radial-gradient(#94A3B8 0.6px, transparent 0.6px)',
                  backgroundSize: '16px 16px',
                }}
              />
            )}

            {/* Elements layers renderer loop */}
            {sortedElements.map((el) => {
              const isSelected = selectedElementId === el.id;
              
              // Resolve dynamic macros/variables inside user elements
              let displayedContent = el.content;
              if (el.type === 'text') {
                if (el.id.includes('name') || el.name.includes('ชื่อ')) {
                  displayedContent = employeeData.name || el.content;
                } else if (el.id.includes('position') || el.name.includes('ตำแหน่ง')) {
                  displayedContent = employeeData.position || el.content;
                } else if (el.id.includes('dept') || el.name.includes('แผนก') || el.name.includes('สังกัด')) {
                  displayedContent = employeeData.department || el.content;
                } else if (el.id.includes('id-val') || el.id.includes('code') || el.name.includes('รหัส')) {
                  displayedContent = employeeData.employeeCode || el.content;
                } else if (el.id.includes('phone') || el.name.includes('เบอร์')) {
                  displayedContent = employeeData.phone || el.content || '02-999-9999';
                } else if (el.id.includes('email') || el.name.includes('เมล')) {
                  displayedContent = employeeData.email || el.content || 'hr@corp.th';
                } else if (el.id.includes('address') || el.name.includes('ที่อยู่')) {
                  displayedContent = employeeData.companyAddress || el.content;
                } else if (el.id.includes('terms') || el.id.includes('term') || el.name.includes('เงื่อนไข') || el.name.includes('กฎ')) {
                  if (el.id.includes('term1') || el.name.includes('ข้อ 1') || el.name.includes('กฎข้อ 1')) {
                    displayedContent = employeeData.cardConditions ? `1. ${employeeData.cardConditions}` : el.content;
                  } else if (el.id.includes('term2') || el.name.includes('ข้อ 2') || el.name.includes('กฎข้อ 2')) {
                    displayedContent = employeeData.companyContact ? `2. ติดต่อกรณีทำหาย: ${employeeData.companyContact}` : el.content;
                  } else if (el.id.includes('term3') || el.name.includes('ข้อ 3') || el.name.includes('กฎข้อ 3')) {
                    displayedContent = employeeData.rfidCode ? `3. ฝังชิป RFID/NFC อ้างอิงระบบความปลอดภัย: ${employeeData.rfidCode}` : el.content;
                  } else {
                    displayedContent = employeeData.cardConditions || el.content;
                  }
                } else if (el.id.includes('rfid') || el.name.includes('ชิป') || el.name.includes('RFID')) {
                  displayedContent = employeeData.rfidCode || el.content;
                }
              }

              // Pre-calculate barcode/qrcode with specific codes
              const barData = employeeData.employeeCode || 'EMP12345';
              const qrData = `https://verify-id.corp.th/emp/${barData}`;

              return (
                <div
                  key={el.id}
                  id={`canvas-layer-${el.id}`}
                  onPointerDown={(e) => handleElementPointerDown(e, el)}
                  className={`absolute group cursor-move select-none ${
                    isSelected ? 'ring-2 ring-blue-500 z-50' : 'hover:ring-1 hover:ring-blue-300'
                  }`}
                  style={{
                    left: `${el.x}px`,
                    top: `${el.y}px`,
                    width: `${el.width}px`,
                    height: `${el.height}px`,
                    zIndex: el.zIndex,
                    opacity: el.opacity !== undefined ? el.opacity : 1,
                  }}
                >
                  {/* LOCK / SELECTION FLAGS OVERLAYS */}
                  {el.isLocked && (
                    <div className="absolute top-0.5 right-0.5 bg-slate-900/80 rounded p-0.5 text-white scale-75 z-40 pointer-events-none">
                      <Lock className="w-3 h-3" />
                    </div>
                  )}

                  {/* 1. LAYER RENDERING: TEXT */}
                  {el.type === 'text' && (
                    <div
                      className="w-full h-full select-none break-words leading-tight"
                      style={{
                        fontFamily: el.fontFamily || 'sans-serif',
                        fontSize: `${el.fontSize || 14}px`,
                        fontWeight: el.fontWeight || 'normal',
                        fontStyle: el.fontStyle || 'normal',
                        color: el.color || '#000000',
                        textAlign: el.textAlign || 'left',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {displayedContent}
                    </div>
                  )}

                  {/* 2. LAYER RENDERING: SHAPE */}
                  {el.type === 'shape' && (
                    <div
                      className="w-full h-full"
                      style={{
                        backgroundColor: el.backgroundColor || 'transparent',
                        borderColor: el.borderColor || 'transparent',
                        borderWidth: el.borderWidth ? `${el.borderWidth}px` : '0px',
                        borderStyle: 'solid',
                        borderRadius: el.id.includes('circle') || el.id.includes('avatar-bg') ? '9999px' : el.borderRadius ? `${el.borderRadius}px` : '0px',
                      }}
                    />
                  )}

                  {/* 3. LAYER RENDERING: RE-SCALED LOGO */}
                  {el.type === 'logo' && (
                    <div className="w-full h-full flex items-center justify-center font-bold text-3xl select-none select-none">
                      <span style={{ color: el.color || '#1E3A8A' }}>{el.content || '💎'}</span>
                    </div>
                  )}

                  {/* 4. LAYER RENDERING: COMPACT EMPLOYEE PORTRAIT PICTURE */}
                  {el.type === 'employee_photo' && (
                    <div 
                      className="w-full h-full overflow-hidden select-none"
                      style={{
                        borderRadius: el.borderRadius ? `${el.borderRadius}px` : '9999px',
                        border: el.borderColor ? `${el.borderWidth || 3}px solid ${el.borderColor}` : 'none',
                        backgroundColor: '#CBD5E1'
                      }}
                    >
                      {employeeData.photo ? (
                        <img
                          src={employeeData.photo}
                          alt="Employee portrait"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover select-none pointer-events-none"
                          style={{
                            transform: `scale(${cropTransform.scale}) rotate(${cropTransform.rotate}deg) translate(${cropTransform.x}px, ${cropTransform.y}px)`,
                            transformOrigin: 'center center'
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1 select-none">
                          <User className="w-8 h-8" />
                          <span className="text-[9px] leading-tight select-none">ไม่มีรูปถ่าย</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 5. LAYER RENDERING: BARCODE VECTOR SVG */}
                  {el.type === 'barcode' && (
                    <div 
                      className="w-full h-full bg-white p-1 select-none pointer-events-none flex items-center justify-center overflow-hidden border border-slate-250 rounded select-none shadow-sm"
                      dangerouslySetInnerHTML={{ __html: generateBarcodeSvg(barData, el.width, el.height) }}
                    />
                  )}

                  {/* 6. LAYER RENDERING: QR CODE VECTOR SVG */}
                  {el.type === 'qrcode' && (
                    <div 
                      className="w-full h-full p-1 bg-white select-none pointer-events-none flex items-center justify-center border border-slate-250 rounded select-none shadow-sm"
                      dangerouslySetInnerHTML={{ __html: generateQrCodeSvg(qrData, el.width) }}
                    />
                  )}

                  {/* LAYER CONTROL DRAG/RESIZE HANDLES INSIDE ACTIVE LAYER BOX */}
                  {isSelected && !el.isLocked && (
                    <>
                      {/* Anchor Corners */}
                      {['nw', 'ne', 'se', 'sw'].map((dir) => (
                        <div
                          key={dir}
                          onPointerDown={(e) => handleResizePointerDown(e, el, dir as any)}
                          className={`absolute w-3 h-3 bg-white border-2 border-blue-600 rounded-full z-50 pointer-events-auto cursor-pointer ${
                            dir === 'nw' ? 'top-0 left-0 -translate-x-1.5 -translate-y-1.5 cursor-nwse-resize' :
                            dir === 'ne' ? 'top-0 right-0 translate-x-1.5 -translate-y-1.5 cursor-nesw-resize' :
                            dir === 'se' ? 'bottom-0 right-0 translate-x-1.5 translate-y-1.5 cursor-nwse-resize' :
                            'bottom-0 left-0 -translate-x-1.5 translate-y-1.5 cursor-nesw-resize'
                          }`}
                        />
                      ))}
                      {/* Edge adjustments */}
                      {['n', 's', 'e', 'w'].map((dir) => (
                        <div
                          key={dir}
                          onPointerDown={(e) => handleResizePointerDown(e, el, dir as any)}
                          className={`absolute bg-blue-500 hover:bg-blue-600 z-40 pointer-events-auto cursor-pointer ${
                            dir === 'n' ? 'top-0 left-1/2 -translate-x-1/2 w-4 h-1 -translate-y-0.5 cursor-ns-resize' :
                            dir === 's' ? 'bottom-0 left-1/2 -translate-x-1/2 w-4 h-1 translate-y-0.5 cursor-ns-resize' :
                            dir === 'e' ? 'right-0 top-1/2 -translate-y-1/2 h-4 w-1 translate-x-0.5 cursor-ew-resize' :
                            'left-0 top-1/2 -translate-y-1/2 h-4 w-1 -translate-x-0.5 cursor-ew-resize'
                          }`}
                        />
                      ))}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
