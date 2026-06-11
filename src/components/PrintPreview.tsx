/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { Printer, X, Layout, FileSpreadsheet, Sparkles, HelpCircle, Eye, Download, Loader2 } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { CardSideDesign, EmployeeIDCard, EmployeeData, CardSize } from '../types';
import { generateBarcodeSvg, generateQrCodeSvg } from '../utils';

interface PrintPreviewProps {
  design: EmployeeIDCard;
  employeeData: EmployeeData;
  batchRecords: EmployeeData[];
  onClose: () => void;
  cardSize: CardSize;
}

export default function PrintPreview({
  design,
  employeeData,
  batchRecords,
  onClose,
  cardSize
}: PrintPreviewProps) {
  // Use uploaded batch records if they exist; otherwise, print the active single employee block as a fallback
  const recordsToPrint = batchRecords.length > 0 ? batchRecords : [employeeData];

  // Mirror state for horizontal duplex printing: Default true so left/right flip matches up
  const [mirrorBackColumns, setMirrorBackColumns] = React.useState<boolean>(true);

  // Determine Dimensions in Centimeters
  const isPortrait = design.orientation === 'portrait';
  const widthCm = isPortrait ? cardSize.heightCm : cardSize.widthCm;
  const heightCm = isPortrait ? cardSize.widthCm : cardSize.heightCm;

  // Standard A4 dimensions
  const a4WidthCm = 21.0;
  const a4HeightCm = 29.7;
  const marginCm = 1.0; // 1cm printable safety margin on outer edges

  // Dynamic Grid Mathematics (Fit cards safely within bounds)
  const columns = Math.floor((a4WidthCm - marginCm * 2) / widthCm);
  const rows = Math.floor((a4HeightCm - marginCm * 2) / heightCm);
  const cardsPerPage = columns * rows;

  // Split records into chunks matching page storage capacity
  const chunkRecords = (arr: EmployeeData[], size: number) => {
    const chunked = [];
    for (let i = 0; i < arr.length; i += size) {
      chunked.push(arr.slice(i, i + size));
    }
    return chunked;
  };

  const pagesOfRecords = chunkRecords(recordsToPrint, cardsPerPage);

  // Export to PDF States
  const [isExporting, setIsExporting] = React.useState<boolean>(false);
  const [progressText, setProgressText] = React.useState<string>('');
  const [progressPercent, setProgressPercent] = React.useState<number>(0);

  const handleExportAllPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const totalPages = pagesOfRecords.length;
    setProgressPercent(5);
    setProgressText(`กำลังตระเตรียมหน้าพิมพ์ของพนักงานทั้งหมด ${totalPages} หน้า A4...`);

    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
        // FRONT
        const stepPercentFront = Math.round(5 + (pageIdx / totalPages) * 90);
        setProgressPercent(stepPercentFront);
        setProgressText(`กำลังเรนเดอร์ หน้าหน้าบัตร แผ่นที่ ${pageIdx + 1}/${totalPages}... (Front)`);

        const frontEl = document.getElementById(`a4-page-front-${pageIdx}`);
        if (!frontEl) {
          throw new Error(`ไม่พบหน้าพิมพ์ด้านหน้าแผ่นที่ ${pageIdx + 1}`);
        }

        const frontCanvas = await html2canvas(frontEl, {
          scale: 2.2, // fine compromises for size, speed and quality
          useCORS: true,
          backgroundColor: '#ffffff'
        });

        const imgDataFront = frontCanvas.toDataURL('image/jpeg', 0.9);

        if (pageIdx > 0 || pdf.getNumberOfPages() > 1) {
          pdf.addPage();
        }
        pdf.addImage(imgDataFront, 'JPEG', 0, 0, 210, 297);

        // BACK
        const stepPercentBack = Math.round(5 + ((pageIdx + 0.5) / totalPages) * 90);
        setProgressPercent(stepPercentBack);
        setProgressText(`กำลังเรนเดอร์ หน้าหลังบัตร แผ่นที่ ${pageIdx + 1}/${totalPages}... (Back)`);

        const backEl = document.getElementById(`a4-page-back-${pageIdx}`);
        if (!backEl) {
          throw new Error(`ไม่พบหน้าพิมพ์ด้านหลังแผ่นที่ ${pageIdx + 1}`);
        }

        const backCanvas = await html2canvas(backEl, {
          scale: 2.2,
          useCORS: true,
          backgroundColor: '#ffffff'
        });

        const imgDataBack = backCanvas.toDataURL('image/jpeg', 0.9);
        pdf.addPage();
        pdf.addImage(imgDataBack, 'JPEG', 0, 0, 210, 297);
      }

      setProgressPercent(95);
      setProgressText('กำลังผนวกโครงสร้าง PDF และดำเนินการบันทึกไฟล์...');

      const filename = `Employee_ID_Cards_Full_A4_Batch_${Date.now()}.pdf`;
      pdf.save(filename);

      setProgressPercent(100);
      setProgressText('ส่งออกเอกสาร PDF สำเร็จเรียบร้อยแล้ว!');
      setTimeout(() => {
        setIsExporting(false);
      }, 1200);
    } catch (error: any) {
      console.error('PDF generation error:', error);
      alert(`การบันทึก PDF ผิดพลาด: ${error?.message || error}`);
      setIsExporting(false);
    }
  };

  // Invoke native browser print dialog
  const handleTriggerBrowserPrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/90 z-50 overflow-y-auto flex flex-col select-none" id="preview-overlay-screen">
      
      {/* Top Header of Print Workspace */}
      <div className="bg-slate-850 px-6 py-4 border-b border-slate-700 flex items-center justify-between text-white shrink-0 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg shadow shadow-blue-500/20">
            <Printer className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              หน้าต่างจัดพิมพ์ลงหน้ากระดาษ A4 (A4 Print Layout Center)
            </h3>
            <p className="text-[11px] text-slate-400">
              ขนาดบัตร {widthCm} x {heightCm} ซม. สัดส่วนพิมพ์จริง {columns} คอลัมน์ x {rows} แถว (รวม {cardsPerPage} ใบต่อหน้า)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs bg-slate-800 hover:bg-slate-750 border border-slate-700 py-2 px-3 rounded-xl cursor-pointer select-none transition-colors">
            <input
              type="checkbox"
              checked={mirrorBackColumns}
              onChange={(e) => setMirrorBackColumns(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 text-blue-650 focus:ring-blue-500 cursor-pointer"
            />
            <span className="font-semibold text-slate-200">สลับคอลัมน์แถวหลังบัตร (Duplex Flip Mirror)</span>
          </label>

          <button
            onClick={handleExportAllPdf}
            disabled={isExporting}
            className={`py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-800/80 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition-colors flex items-center gap-1.5 ${isExporting ? 'opacity-70 cursor-not-allowed' : ''}`}
            id="pdf-sys-export-all"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>ส่งออก PDF ({batchRecords.length > 0 ? `ทั้งหมด ${batchRecords.length} ใบ` : '1 ใบ'})</span>
          </button>

          <button
            onClick={handleTriggerBrowserPrint}
            className="py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition-colors flex items-center gap-1.5"
            id="print-sys-execute"
          >
            <Printer className="w-4 h-4" />
            <span>กดสั่งพิมพ์ (Start Print)</span>
          </button>
          
          <button
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Print preview space */}
      <div className="flex-1 p-6 md:p-10 flex flex-col items-center gap-8 bg-slate-950 text-slate-300 relative">
        
        {/* Dynamic Warning Notification */}
        <div className="max-w-3xl w-full bg-slate-800 border border-slate-700 rounded-2xl p-4 flex gap-4 text-xs leading-relaxed shadow-lg">
          <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
          <div className="space-y-1 text-slate-300">
            <h5 className="font-bold text-slate-200">คำแนะนำสำคัญสำหรับการพิมพ์ด้วยเว็บบราวเซอร์!</h5>
            <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-400">
              <li>เมื่อเข้าสู่เมนูปริ้นเตอร์บราวเซอร์ กรุณาเปิดตัวเลือก <strong>"พื้นหลังภาพพิมพ์ (Background graphics)"</strong> เสมอ เพื่อให้แถบสีแสดงผลสวยงาม</li>
              <li>ปรับตัวเลือกระยะขอบกลายเครื่องพิมพ์เป็น <strong>"ไม่มีระยะขอบ (None)"</strong> หรือ <strong>"กำหนดเอง (Minimum)"</strong> เพื่อให้อยู่กึ่งกลางหน้าตามการทาบ</li>
              <li>ความยาวที่คำนวณเซนติเมตรจะสัมพันธ์กับไม้บรรทัดปริ้นเตอร์ A4 ชนิด 300 DPI ได้มาตรฐานอุตสาหกรรมในทันที!</li>
            </ol>
          </div>
        </div>

        {/* PRINT CARDS PAGES WRAPPER */}
        <div className="space-y-12 w-full flex flex-col items-center" id="print-sheet-pages-list">
          {pagesOfRecords.map((pageRecords, pageIdx) => {
            return (
              <div 
                key={`print-page-${pageIdx}`}
                className="space-y-8 flex flex-col items-center"
              >
                <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                  <Layout className="w-3.5 h-3.5" /> หน้ากระดาษพิมพ์แผ่นที่ {pageIdx + 1} (แผ่นหน้าบัตร - Front Side Paper)
                </div>

                {/* Simulated physical A4 sheet aligned vertical (21cm x 29.7cm translated perfectly using standard CSS-cm blocks) */}
                <div 
                  className="print-page bg-white text-slate-900 shadow-2xl relative border border-slate-300 select-none flex flex-wrap content-start p-[1cm]"
                  style={{
                    width: '21cm',
                    height: '29.7cm',
                    padding: `${marginCm}cm`,
                    boxSizing: 'border-box',
                    overflow: 'hidden'
                  }}
                  id={`a4-page-front-${pageIdx}`}
                >
                  {/* Grid Renderer */}
                  {pageRecords.map((rec, cardIdx) => {
                    const qrData = `https://verify-id.corp.th/emp/${rec.employeeCode || '000'}`;
                    return (
                      <div
                        key={`front-card-${rec.id}-${cardIdx}`}
                        className="relative overflow-hidden print-card-shell"
                        style={{
                          width: `${widthCm}cm`,
                          height: `${heightCm}cm`,
                          backgroundColor: design.front.backgroundColor,
                          border: '1px dashed #D1D5DB', // Cutting helper line
                          boxSizing: 'border-box'
                        }}
                      >

                        {/* Rendering core elements mapped to Excel record dynamically! */}
                        {design.front.elements.map((el) => {
                          let content = el.content;
                          
                          // Dynamic Variable replacement loops
                          if (el.type === 'text') {
                            if (el.id.includes('name') || el.name.includes('ชื่อ')) {
                              content = rec.name;
                            } else if (el.id.includes('position') || el.name.includes('ตำแหน่ง')) {
                              content = rec.position;
                            } else if (el.id.includes('dept') || el.name.includes('แผนก') || el.name.includes('ฝ่าย')) {
                              content = rec.department;
                            } else if (el.id.includes('code') || el.id.includes('id-val') || el.name.includes('รหัส')) {
                              content = rec.employeeCode;
                            } else if (el.id.includes('phone') || el.name.includes('เบอร์')) {
                              content = rec.phone || el.content || '02-999-9999';
                            } else if (el.id.includes('email') || el.name.includes('เมล')) {
                              content = rec.email || el.content || 'hr@corp.th';
                            } else if (el.id.includes('address') || el.name.includes('ที่อยู่')) {
                              content = rec.companyAddress || el.content || '';
                            } else if (el.id.includes('terms') || el.id.includes('term') || el.name.includes('เงื่อนไข') || el.name.includes('กฎ')) {
                              if (el.id.includes('term1') || el.name.includes('ข้อ 1') || el.name.includes('กฎข้อ 1')) {
                                content = rec.cardConditions ? `1. ${rec.cardConditions}` : el.content;
                              } else if (el.id.includes('term2') || el.name.includes('ข้อ 2') || el.name.includes('กฎข้อ 2')) {
                                content = rec.companyContact ? `2. ติดต่อกรณีทำหาย: ${rec.companyContact}` : el.content;
                              } else if (el.id.includes('term3') || el.name.includes('ข้อ 3') || el.name.includes('กฎข้อ 3')) {
                                content = rec.rfidCode ? `3. ฝังชิป RFID/NFC อ้างอิงระบบความปลอดภัย: ${rec.rfidCode}` : el.content;
                              } else {
                                content = rec.cardConditions || el.content;
                              }
                            } else if (el.id.includes('rfid') || el.name.includes('ชิป') || el.name.includes('RFID')) {
                              content = rec.rfidCode || el.content || '';
                            }
                          }

                          // Compute percent scaling relative to designer canvas size width
                          const designWidth = design.orientation === 'portrait' ? cardSize.heightPx : cardSize.widthPx;
                          const designHeight = design.orientation === 'portrait' ? cardSize.widthPx : cardSize.heightPx;

                          // Translate designer pixels directly to centimeters proportion
                          const destX = (el.x / designWidth) * widthCm;
                          const destY = (el.y / designHeight) * heightCm;
                          const destW = (el.width / designWidth) * widthCm;
                          const destH = (el.height / designHeight) * heightCm;
                          const fontSizeCm = el.fontSize ? (el.fontSize / designWidth) * widthCm : 0.3;

                          // Inner crop offset
                          const parts = (rec.startDate || '100_0_0_0').split('_');
                          const innerScale = (parseFloat(parts[0]) || 100) / 100;
                          const innerRotate = parseFloat(parts[1]) || 0;
                          const innerX = parseFloat(parts[2]) || 0;
                          const innerY = parseFloat(parts[3]) || 0;

                          return (
                            <div
                              key={`el-print-f-${el.id}`}
                              className="absolute"
                              style={{
                                left: `${destX}cm`,
                                top: `${destY}cm`,
                                width: `${destW}cm`,
                                height: `${destH}cm`,
                                zIndex: el.zIndex,
                                opacity: el.opacity !== undefined ? el.opacity : 1
                              }}
                            >
                              {/* 1. TEXT */}
                              {el.type === 'text' && (
                                <div
                                  style={{
                                    fontFamily: el.fontFamily || 'Inter',
                                    fontSize: `${fontSizeCm}cm`,
                                    fontWeight: el.fontWeight || 'normal',
                                    fontStyle: el.fontStyle || 'normal',
                                    color: el.color || '#000000',
                                    textAlign: el.textAlign || 'left',
                                    lineHeight: 1.1,
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-word'
                                  }}
                                >
                                  {content}
                                </div>
                              )}

                              {/* 2. SHAPE */}
                              {el.type === 'shape' && (
                                <div
                                  className="w-full h-full"
                                  style={{
                                    backgroundColor: el.backgroundColor || 'transparent',
                                    borderColor: el.borderColor || 'transparent',
                                    borderWidth: el.borderWidth ? `${(el.borderWidth / designWidth) * widthCm}cm` : '0px',
                                    borderStyle: 'solid',
                                    borderRadius: el.id.includes('circle') || el.id.includes('avatar-bg') ? '9999px' : el.borderRadius ? `${(el.borderRadius / designWidth) * widthCm}cm` : '0px'
                                  }}
                                />
                              )}

                              {/* 3. LOGO */}
                              {el.type === 'logo' && (
                                <div 
                                  className="w-full h-full flex items-center justify-center font-bold"
                                  style={{ fontSize: `${fontSizeCm * 1.5}cm`, color: el.color || '#1E3A8A' }}
                                >
                                  {el.content || '💎'}
                                </div>
                              )}

                              {/* 4. AVATAR */}
                              {el.type === 'employee_photo' && (
                                <div 
                                  className="w-full h-full overflow-hidden"
                                  style={{
                                    borderRadius: el.borderRadius ? `${(el.borderRadius / designWidth) * widthCm}cm` : '9999px',
                                    border: el.borderColor ? `${(el.borderWidth || 3) / designWidth * widthCm}cm solid ${el.borderColor}` : 'none',
                                    backgroundColor: '#CBD5E1'
                                  }}
                                >
                                  {rec.photo ? (
                                    <img
                                      src={rec.photo}
                                      alt="Portrait"
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                      style={{
                                        transform: `scale(${innerScale}) rotate(${innerRotate}deg) translate(${innerX}px, ${innerY}px)`
                                      }}
                                    />
                                  ) : (
                                    <div className="w-full h-full bg-slate-350 flex items-center justify-center" />
                                  )}
                                </div>
                              )}

                              {/* 5. BARCODE */}
                              {el.type === 'barcode' && (
                                <div 
                                  className="w-full h-full bg-white p-1 flex items-center justify-center overflow-hidden border border-slate-300 rounded"
                                  dangerouslySetInnerHTML={{ __html: generateBarcodeSvg(rec.employeeCode || '00', el.width, el.height) }}
                                />
                              )}

                              {/* 6. QRCODE */}
                              {el.type === 'qrcode' && (
                                <div 
                                  className="w-full h-full p-1 bg-white flex items-center justify-center overflow-hidden border border-slate-300 rounded"
                                  dangerouslySetInnerHTML={{ __html: generateQrCodeSvg(qrData, el.width) }}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* Back side panel of this Page (Renders matching backsides in matching grid coordinates!) */}
                <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5 mt-4">
                  <Layout className="w-3.5 h-3.5" /> หน้ากระดาษพิมพ์แผ่นที่ {pageIdx + 1} (แผ่นหลังบัตร - Back Side Paper)
                </div>

                <div 
                  className="print-page bg-white text-slate-900 shadow-2xl relative border border-slate-300 select-none flex flex-wrap content-start p-[1cm]"
                  style={{
                    width: '21cm',
                    height: '29.7cm',
                    padding: `${marginCm}cm`,
                    boxSizing: 'border-box',
                    overflow: 'hidden'
                  }}
                  id={`a4-page-back-${pageIdx}`}
                >
                  {/* Grid Renderer BACK SIDES */}
                  {pageRecords.map((unused_rec, cardIdx) => {
                    let rec: EmployeeData | null = unused_rec;
                    if (mirrorBackColumns) {
                      const r = Math.floor(cardIdx / columns);
                      const c_back = cardIdx % columns;
                      const c_front = columns - 1 - c_back;
                      const mirroredCardIdx = r * columns + c_front;
                      rec = mirroredCardIdx < pageRecords.length ? pageRecords[mirroredCardIdx] : null;
                    }

                    if (!rec) {
                      return (
                        <div
                          key={`back-card-empty-${cardIdx}`}
                          className="relative overflow-hidden opacity-0"
                          style={{
                            width: `${widthCm}cm`,
                            height: `${heightCm}cm`,
                            boxSizing: 'border-box'
                          }}
                        />
                      );
                    }

                    const qrData = `https://verify-id.corp.th/emp/${rec.employeeCode || '000'}`;
                    return (
                      <div
                        key={`back-card-${rec.id}-${cardIdx}`}
                        className="relative overflow-hidden print-card-shell"
                        style={{
                          width: `${widthCm}cm`,
                          height: `${heightCm}cm`,
                          backgroundColor: design.back.backgroundColor,
                          border: '1px dashed #D1D5DB', // Cutting helper line
                          boxSizing: 'border-box'
                        }}
                      >
                        {/* Rendering backside elements */}
                        {design.back.elements.map((el) => {
                          let content = el.content;
                          
                          // Dynamic Variable replacement loops
                          if (el.type === 'text') {
                            if (el.id.includes('name') || el.name.includes('ชื่อ')) {
                              content = rec.name;
                            } else if (el.id.includes('position') || el.name.includes('ตำแหน่ง')) {
                              content = rec.position;
                            } else if (el.id.includes('dept') || el.name.includes('แผนก') || el.name.includes('ฝ่าย')) {
                              content = rec.department;
                            } else if (el.id.includes('code') || el.id.includes('id-val') || el.name.includes('รหัส')) {
                              content = rec.employeeCode;
                            } else if (el.id.includes('phone') || el.name.includes('เบอร์')) {
                              content = rec.phone || el.content || '02-999-9999';
                            } else if (el.id.includes('email') || el.name.includes('เมล')) {
                              content = rec.email || el.content || 'hr@corp.th';
                            } else if (el.id.includes('address') || el.name.includes('ที่อยู่')) {
                              content = rec.companyAddress || el.content || '';
                            } else if (el.id.includes('terms') || el.id.includes('term') || el.name.includes('เงื่อนไข') || el.name.includes('กฎ')) {
                              if (el.id.includes('term1') || el.name.includes('ข้อ 1') || el.name.includes('กฎข้อ 1')) {
                                content = rec.cardConditions ? `1. ${rec.cardConditions}` : el.content;
                              } else if (el.id.includes('term2') || el.name.includes('ข้อ 2') || el.name.includes('กฎข้อ 2')) {
                                content = rec.companyContact ? `2. ติดต่อกรณีทำหาย: ${rec.companyContact}` : el.content;
                              } else if (el.id.includes('term3') || el.name.includes('ข้อ 3') || el.name.includes('กฎข้อ 3')) {
                                content = rec.rfidCode ? `3. ฝังชิป RFID/NFC อ้างอิงระบบความปลอดภัย: ${rec.rfidCode}` : el.content;
                              } else {
                                content = rec.cardConditions || el.content;
                              }
                            } else if (el.id.includes('rfid') || el.name.includes('ชิป') || el.name.includes('RFID')) {
                              content = rec.rfidCode || el.content || '';
                            }
                          }

                          const designWidth = design.orientation === 'portrait' ? cardSize.heightPx : cardSize.widthPx;
                          const designHeight = design.orientation === 'portrait' ? cardSize.widthPx : cardSize.heightPx;

                          const destX = (el.x / designWidth) * widthCm;
                          const destY = (el.y / designHeight) * heightCm;
                          const destW = (el.width / designWidth) * widthCm;
                          const destH = (el.height / designHeight) * heightCm;
                          const fontSizeCm = el.fontSize ? (el.fontSize / designWidth) * widthCm : 0.3;

                          return (
                            <div
                              key={`el-print-b-${el.id}`}
                              className="absolute"
                              style={{
                                left: `${destX}cm`,
                                top: `${destY}cm`,
                                width: `${destW}cm`,
                                height: `${destH}cm`,
                                zIndex: el.zIndex,
                                opacity: el.opacity !== undefined ? el.opacity : 1
                              }}
                            >
                              {/* 1. TEXT */}
                              {el.type === 'text' && (
                                <div
                                  style={{
                                    fontFamily: el.fontFamily || 'Inter',
                                    fontSize: `${fontSizeCm}cm`,
                                    fontWeight: el.fontWeight || 'normal',
                                    fontStyle: el.fontStyle || 'normal',
                                    color: el.color || '#000000',
                                    textAlign: el.textAlign || 'left',
                                    lineHeight: 1.1,
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-word'
                                  }}
                                >
                                  {content}
                                </div>
                              )}

                              {/* 2. SHAPE */}
                              {el.type === 'shape' && (
                                <div
                                  className="w-full h-full"
                                  style={{
                                    backgroundColor: el.backgroundColor || 'transparent',
                                    borderColor: el.borderColor || 'transparent',
                                    borderWidth: el.borderWidth ? `${(el.borderWidth / designWidth) * widthCm}cm` : '0px',
                                    borderStyle: 'solid',
                                    borderRadius: el.id.includes('circle') || el.id.includes('avatar-bg') ? '9999px' : el.borderRadius ? `${(el.borderRadius / designWidth) * widthCm}cm` : '0px'
                                  }}
                                />
                              )}

                              {/* 3. LOGO */}
                              {el.type === 'logo' && (
                                <div 
                                  className="w-full h-full flex items-center justify-center font-bold"
                                  style={{ fontSize: `${fontSizeCm * 1.5}cm`, color: el.color || '#1E3A8A' }}
                                >
                                  {el.content || '💎'}
                                </div>
                              )}

                              {/* 4. BACKGROUND / OTHER ELEMENTS */}
                              {el.type === 'barcode' && (
                                <div 
                                  className="w-full h-full bg-white p-1 flex items-center justify-center overflow-hidden border border-slate-300 rounded"
                                  dangerouslySetInnerHTML={{ __html: generateBarcodeSvg(rec.employeeCode || '00', el.width, el.height) }}
                                />
                              )}

                              {/* 5. QRCODE */}
                              {el.type === 'qrcode' && (
                                <div 
                                  className="w-full h-full p-1 bg-white flex items-center justify-center overflow-hidden border border-slate-300 rounded"
                                  dangerouslySetInnerHTML={{ __html: generateQrCodeSvg(qrData, el.width) }}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

              </div>
            );
          })}
        </div>

      </div>

      {/* Dynamic PDF Generation Overlay Progress */}
      {isExporting && (
        <div className="fixed inset-0 bg-slate-950/85 z-[100] flex flex-col items-center justify-center p-6 backdrop-blur-sm" id="pdf-export-progress-overlay">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full shadow-2xl flex flex-col items-center text-center space-y-6">
            <div className="relative flex items-center justify-center">
              <div className="w-20 h-20 rounded-full border-4 border-slate-800 flex items-center justify-center">
                <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
              </div>
              <div className="absolute font-bold text-xs text-slate-300">
                {progressPercent}%
              </div>
            </div>
            
            <div className="space-y-2 w-full">
              <h4 className="text-white font-bold text-base">กำลังสร้างเอกสาร PDF คุณภาพสูง...</h4>
              <p className="text-xs text-slate-400 font-medium min-h-[32px] leading-relaxed">
                {progressText}
              </p>
            </div>
            
            {/* Progress bar container */}
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div 
                className="bg-emerald-500 h-full transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="text-[10px] text-slate-500">
              กรุณาเปิดหน้าต่างนี้ไว้จนกว่ากระบวนการส่งออกจะสมบูรณ์
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
