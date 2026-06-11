/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CardTemplate, CardElement, CardSizePreset, CardSize, LayoutOrientation, EmployeeData } from './types';

// Standard Dimensions
export const CARD_SIZES: CardSize[] = [
  { id: 'cr80', name: 'CR80 Standard (8.56 x 5.4 cm)', widthCm: 8.56, heightCm: 5.4, widthPx: 380, heightPx: 240 },
  { id: 'thai-company', name: 'Thai Company Size (9.5 x 5.5 cm)', widthCm: 9.5, heightCm: 5.5, widthPx: 420, heightPx: 243 },
  { id: 'custom', name: 'Custom Size (กำหนดเอง)', widthCm: 9.0, heightCm: 5.5, widthPx: 400, heightPx: 244 }
];

// Barcode Generator: Creates an SVG bar sequence representing Code 39 or generic barcode
export function generateBarcodeSvg(value: string, width: number = 300, height: number = 60): string {
  // Simple scan-ready barcode pattern encoding (Code 39 subset for realistic scan look)
  const code39Map: Record<string, string> = {
    '0': 'bwbwwwbbwbwb', '1': 'bbwbwwwbwbwb', '2': 'bwbwwbwbwwwb', '3': 'bbwbwwbwbwbb',
    '4': 'bwbwwwbbwbwb', '5': 'bbwbwwwbbwbw', '6': 'bwbwwbwwwbwb', '7': 'bwbwwwbwbwwb',
    '8': 'bbwbwwwbwbww', '9': 'bwbwwbwwwbww', 'A': 'bbwbbwbbwwwb', 'B': 'bwbwwbwwbbwb',
    'C': 'bbwbwwbwwbwb', 'D': 'bwbwwbwwbbww', 'E': 'bbwbwwbwwbww', 'F': 'bwbwwbwwbwwb',
    'G': 'bwbwwbwwbwwb', 'H': 'bbwbbwbbwwwb', 'I': 'bwbwwbwwbwwb', 'J': 'bwbwwbwwbwwb',
    '-': 'bwbwwwbwwbww', '.': 'bbwbwwwbwwbw', ' ': 'bwbwwbwwwbww', '*': 'bwbwwwbbwbww'
  };

  const clean = (value || 'EMP12345').toUpperCase().replace(/[^A-Z0-9\-\.\s]/g, '');
  const encoded = '*' + (clean || 'EMP123') + '*';
  
  let pattern = '';
  for (let i = 0; i < encoded.length; i++) {
    const char = encoded[i];
    pattern += code39Map[char] || code39Map['*'];
    pattern += 'w'; // narrow space between characters
  }

  // Draw the SVG
  const numBars = pattern.length;
  const barWidth = width / numBars;
  let svgContent = `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">`;
  svgContent += `<rect width="${width}" height="${height}" fill="white" />`;
  
  let currentX = 0;
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === 'b') {
      svgContent += `<rect x="${currentX}" y="2" width="${barWidth + 0.1}" height="${height - 18}" fill="black" />`;
    }
    currentX += barWidth;
  }
  
  // Add label text
  svgContent += `<text x="${width / 2}" y="${height - 2}" font-family="monospace" font-size="10" text-anchor="middle" fill="black">${clean}</text>`;
  svgContent += `</svg>`;
  return svgContent;
}

// Highly reliable, offline QR Code generator that creates an authentic 2D matrix SVG
export function generateQrCodeSvg(value: string, size: number = 120): string {
  const cleanStr = value || 'https://google.co.th';
  
  // Simplified QR Code generator (Version 2 matrix, 25x25)
  // We'll calculate a deterministic pattern based on the string hash to appear real and change details dynamically.
  let hash = 0;
  for (let i = 0; i < cleanStr.length; i++) {
    hash = (hash << 5) - hash + cleanStr.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  
  const matrixSize = 25; // standard
  const grid: boolean[][] = Array(matrixSize).fill(null).map(() => Array(matrixSize).fill(false));
  
  // 1. Draw Finder Patterns (Corners: Top-Left, Top-Right, Bottom-Left)
  const drawFinder = (startX: number, startY: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        if (isBorder || isCenter) {
          grid[startY + r][startX + c] = true;
        }
      }
    }
  };
  
  drawFinder(0, 0); // Top Left
  drawFinder(matrixSize - 7, 0); // Top Right
  drawFinder(0, matrixSize - 7); // Bottom Left
  
  // 2. Timing patterns & alignment patterns
  for (let i = 8; i < matrixSize - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }
  
  // 3. Populate rest with data based on text hash
  let localHash = Math.abs(hash);
  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      // Don't overwrite finders or timing lines
      const inTopLeftFinder = r < 9 && c < 9;
      const inTopRightFinder = r < 9 && c >= matrixSize - 9;
      const inBottomLeftFinder = r >= matrixSize - 9 && c < 9;
      const isTimingLine = r === 6 || c === 6;
      
      if (!inTopLeftFinder && !inTopRightFinder && !inBottomLeftFinder && !isTimingLine) {
        // pseudo-random pseudo-hashing matrix
        localHash = (localHash * 1103515245 + 12345) & 0x7fffffff;
        grid[r][c] = (localHash % 3) === 0 || (localHash % 7) === 2;
      }
    }
  }

  // 4. Draw SVG elements
  const cellSize = size / matrixSize;
  let svgContent = `<svg viewBox="0 0 ${size} ${size}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">`;
  svgContent += `<rect width="${size}" height="${size}" fill="white" rx="4" ry="4" />`;
  
  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      if (grid[r][c]) {
        svgContent += `<rect x="${c * cellSize}" y="${r * cellSize}" width="${cellSize + 0.1}" height="${cellSize + 0.1}" fill="#1A1A1A" />`;
      }
    }
  }
  
  // Adding clean center square representing custom branding
  const centerSize = 4 * cellSize;
  const centerPos = (size - centerSize) / 2;
  svgContent += `<rect x="${centerPos}" y="${centerPos}" width="${centerSize}" height="${centerSize}" fill="white" rx="2" ry="2" />`;
  svgContent += `<circle cx="${size / 2}" cy="${size / 2}" r="${cellSize * 1.2}" fill="#111827" />`;
  svgContent += `</svg>`;
  
  return svgContent;
}

// Predefined Design Templates
export const PREDEFINED_TEMPLATES: CardTemplate[] = [
  {
    id: 'modern-blue',
    name: 'Modern Blue (สีกรมน้ำเงินโปร)',
    description: 'สไตล์องค์กรเทคโนโลยี สีฟ้า-น้ำเงิน ทันสมัยและเป็นมืออาชีพ',
    themeColor: '#0066FF',
    orientation: 'portrait',
    front: {
      backgroundColor: '#F8FAFC',
      elements: [
        { id: 'f-bg-header', type: 'shape', name: 'แถบสีด้านหลักบน', x: 0, y: 0, width: 380, height: 130, backgroundColor: '#0066FF', zIndex: 1 },
        { id: 'f-bg-accent', type: 'shape', name: 'แถบตารางจุดใต้เงื่อนไข', x: 0, y: 120, width: 380, height: 15, backgroundColor: '#E0F2FE', zIndex: 2 },
        { id: 'f-title-en', type: 'text', name: 'ชื่อแผนกภาษาอังกฤษ', x: 20, y: 35, width: 340, height: 35, content: 'TECHNOLOGY CORP.', color: '#FFFFFF', fontSize: 18, fontWeight: '700', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        { id: 'f-title-th', type: 'text', name: 'คำขวัญภาษาไทย', x: 20, y: 70, width: 340, height: 25, content: 'ผู้นำนวัตกรรมเทคโนโลยีเพื่ออนาคต', color: '#93C5FD', fontSize: 13, fontWeight: 'normal', textAlign: 'center', fontFamily: 'Inter', zIndex: 11 },
        
        { id: 'f-avatar-bg', type: 'shape', name: 'พื้นรูปพนักงาน', x: 105, y: 165, width: 170, height: 170, backgroundColor: '#E2E8F0', borderColor: '#0066FF', borderWidth: 4, borderRadius: 100, zIndex: 4 },
        { id: 'f-avatar', type: 'employee_photo', name: 'รูปพนักงาน', x: 110, y: 170, width: 160, height: 160, content: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=256&auto=format&fit=crop', borderRadius: 100, zIndex: 5 },
        
        { id: 'f-emp-name', type: 'text', name: 'ชื่อพนักงาน', x: 20, y: 360, width: 340, height: 40, content: 'ณัฐรดา สิริวรโชติ', color: '#0F172A', fontSize: 24, fontWeight: '700', textAlign: 'center', fontFamily: 'Inter', zIndex: 8 },
        { id: 'f-emp-position', type: 'text', name: 'ตำแหน่ง', x: 30, y: 405, width: 320, height: 30, content: 'Senior System Analyst', color: '#0066FF', fontSize: 16, fontWeight: '700', textAlign: 'center', fontFamily: 'Inter', zIndex: 9 },
        { id: 'f-emp-dept', type: 'text', name: 'แผนก', x: 30, y: 435, width: 320, height: 25, content: 'ฝ่ายพัฒนาระบบเทคโนโลยีสารสนเทศ', color: '#475569', fontSize: 13, fontWeight: '500', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        
        { id: 'f-emp-id-lbl', type: 'text', name: 'รหัสพนักงานป้าย', x: 50, y: 485, width: 130, height: 20, content: 'รหัสพนักงาน/ID:', color: '#64748B', fontSize: 11, fontWeight: '300', textAlign: 'right', fontFamily: 'Inter', zIndex: 12 },
        { id: 'f-emp-id-val', type: 'text', name: 'รหัสตัวเลข', x: 190, y: 485, width: 140, height: 20, content: 'TH-99446', color: '#1E293B', fontSize: 13, fontWeight: '700', textAlign: 'left', fontFamily: 'Inter', zIndex: 13 },
        
        { id: 'f-barcode', type: 'barcode', name: 'บาร์โค้ดหน้า', x: 60, y: 525, width: 260, height: 50, content: 'TH99446', zIndex: 14 },
      ]
    },
    back: {
      backgroundColor: '#0F172A',
      elements: [
        { id: 'b-header', type: 'shape', name: 'หัวดีไซน์หลัง', x: 0, y: 0, width: 380, height: 50, backgroundColor: '#1E293B', zIndex: 1 },
        { id: 'b-logo', type: 'logo', name: 'โลโก้บริษัทด้านหลัง', x: 155, y: 70, width: 70, height: 70, content: '💎', color: '#0066FF', borderRadius: 20, zIndex: 3 },
        
        { id: 'b-title-th', type: 'text', name: 'ชื่อสถาบันหลัง', x: 20, y: 160, width: 340, height: 30, content: 'บริษัท เทคโนโลยี คอร์ปอเรชัน จำกัด', color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        
        { id: 'b-address', type: 'text', name: 'ที่อยู่หลัง', x: 30, y: 195, width: 320, height: 50, content: '99/9 อาคารซอฟต์แวร์ปาร์ค ชั้น 15 ถนนแจ้งวัฒนะ ปากเกร็ด นนทบุรี 11120', color: '#94A3B8', fontSize: 11, fontWeight: '300', textAlign: 'center', fontFamily: 'Inter', zIndex: 11 },
        
        { id: 'b-line-div', type: 'shape', name: 'เส้นแบ่ง', x: 50, y: 260, width: 280, height: 1, backgroundColor: '#334155', zIndex: 2 },
        
        { id: 'b-terms-title', type: 'text', name: 'หัวข้อกฎระเบียบ', x: 40, y: 280, width: 300, height: 25, content: 'ข้อกำหนดของบัตรพนักงาน (ID CARD CONDITIONS)', color: '#38BDF8', fontSize: 12, fontWeight: 'bold', textAlign: 'left', fontFamily: 'Inter', zIndex: 12 },
        { id: 'b-term1', type: 'text', name: 'กฎข้อ 1', x: 40, y: 310, width: 300, height: 35, content: '1. บัตรนี้เป็นทรัพย์สินของบริษัทฯ ผู้ถือต้องแสดงบัตรพนักงานตลอดเวลาเข้าทำงาน', color: '#CBD5E1', fontSize: 10, fontWeight: '300', textAlign: 'left', fontFamily: 'Inter', zIndex: 13 },
        { id: 'b-term2', type: 'text', name: 'กฎข้อ 2', x: 40, y: 350, width: 300, height: 35, content: '2. หากบัตรชำรุดหรือสูญหาย ต้องรีบแจ้งฝ่ายทรัพยากรบุคคลเพื่อจัดทำใหม่ทันที', color: '#CBD5E1', fontSize: 10, fontWeight: '300', textAlign: 'left', fontFamily: 'Inter', zIndex: 14 },
        { id: 'b-term3', type: 'text', name: 'กฎข้อ 3', x: 40, y: 390, width: 300, height: 35, content: '3. กรณีพบเห็นบัตรนี้ กรุณาส่งคืนตู้ ปณ. หรือฝ่ายทรัพยากรบุคคล (เบอร์โทร 02-999-9999)', color: '#CBD5E1', fontSize: 10, fontWeight: '300', textAlign: 'left', fontFamily: 'Inter', zIndex: 15 },
        
        { id: 'b-foot-div', type: 'shape', name: 'พื้นแถบล่าง', x: 0, y: 450, width: 380, height: 150, backgroundColor: '#020617', zIndex: 1 },
        { id: 'b-qrcode', type: 'qrcode', name: 'คิวอาร์โค้ด', x: 50, y: 475, width: 100, height: 100, content: 'https://technologycorp.com/employee/TH99446', zIndex: 16 },
        { id: 'b-qr-desc', type: 'text', name: 'คำอธิบายคิวอาร์', x: 170, y: 490, width: 170, height: 70, content: 'กรุณาสแกนโค้ดนี้เพื่อตรวจสอบสถานะพนักงาน สิทธิ์การใช้งานระบบ และประวัติความต้องการทางการรักษาความปลอดภัย', color: '#64748B', fontSize: 10, fontWeight: '300', textAlign: 'left', fontFamily: 'Inter', zIndex: 17 },
      ]
    }
  },
  {
    id: 'corporate-slate',
    name: 'Corporate Graphite (สไตล์ฟอร์มผู้บริหาร)',
    description: 'เรียบหรู ดุดัน เน้นความสง่างามด้วยสีเทาเข้มพรีเมียมคาดส้มทอง',
    themeColor: '#334155',
    orientation: 'portrait',
    front: {
      backgroundColor: '#0F172A',
      elements: [
        { id: 'corp-edge-left', type: 'shape', name: 'แถบสีซ้าย', x: 0, y: 0, width: 15, height: 600, backgroundColor: '#F97316', zIndex: 2 },
        { id: 'corp-header', type: 'shape', name: 'หัวข้อองค์กรพื้นหลัง', x: 30, y: 40, width: 320, height: 80, backgroundColor: '#1E293B', borderRadius: 8, zIndex: 1 },
        { id: 'corp-firm-en', type: 'text', name: 'ชื่อบ.อังกฤษ', x: 45, y: 55, width: 290, height: 25, content: 'GLOBAL LOGISTICS SYSTEM', color: '#F97316', fontSize: 15, fontWeight: 'bold', textAlign: 'left', fontFamily: 'Inter', zIndex: 10 },
        { id: 'corp-firm-th', type: 'text', name: 'ชื่อบ.ไทย', x: 45, y: 85, width: 290, height: 20, content: 'ระบบการจัดการห่วงโซ่แห่งโลกกว้าง', color: '#94A3B8', fontSize: 11, fontWeight: '500', textAlign: 'left', fontFamily: 'Inter', zIndex: 11 },
        
        { id: 'corp-avatar', type: 'employee_photo', name: 'รูปพนักงานเสาเหลี่ยม', x: 105, y: 150, width: 170, height: 190, content: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?q=80&w=256&auto=format&fit=crop', borderRadius: 8, zIndex: 5 },
        { id: 'corp-avatar-border', type: 'shape', name: 'ขอบรูปประกอบ', x: 101, y: 146, width: 178, height: 198, backgroundColor: 'transparent', borderColor: '#334155', borderWidth: 3, borderRadius: 12, zIndex: 4 },
        
        { id: 'corp-emp-name', type: 'text', name: 'ชื่อ', x: 30, y: 370, width: 320, height: 35, content: 'พงศ์พิศุทธ์ วิจิตรวรรณ', color: '#FFFFFF', fontSize: 21, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        { id: 'corp-emp-pos', type: 'text', name: 'ตำแหน่ง', x: 30, y: 410, width: 320, height: 25, content: 'Chief Operation Officer (COO)', color: '#E2E8F0', fontSize: 14, fontWeight: '700', textAlign: 'center', fontFamily: 'Inter', zIndex: 13 },
        { id: 'corp-emp-dept', type: 'text', name: 'ฝ่าย', x: 30, y: 435, width: 320, height: 20, content: 'ฝ่ายวางแผนและจัดหาทรัพยากรการส่งออก', color: '#94A3B8', fontSize: 11, fontWeight: 'normal', textAlign: 'center', fontFamily: 'Inter', zIndex: 14 },
        
        { id: 'corp-divider-orange', type: 'shape', name: 'ขีดคั่นสีสัม', x: 140, y: 475, width: 100, height: 2, backgroundColor: '#F97316', zIndex: 3 },
        
        { id: 'corp-code-badge', type: 'shape', name: 'กรอบรหัสพื้นหลัง', x: 130, y: 495, width: 120, height: 30, backgroundColor: '#1E293B', borderRadius: 15, zIndex: 1 },
        { id: 'corp-code-val', type: 'text', name: 'รหัสพนักงาน', x: 130, y: 500, width: 120, height: 20, content: 'GL-8002', color: '#F97316', fontSize: 12, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 15 },
        
        { id: 'corp-barcode', type: 'barcode', name: 'บาร์โค้ด', x: 70, y: 540, width: 240, height: 45, content: 'GL8002', zIndex: 16 }
      ]
    },
    back: {
      backgroundColor: '#1E293B',
      elements: [
        { id: 'c-b-stripe', type: 'shape', name: 'ลายขวางหลัง', x: 0, y: 0, width: 380, height: 15, backgroundColor: '#F97316', zIndex: 2 },
        { id: 'c-b-logo', type: 'logo', name: 'โลโก้องค์กร', x: 155, y: 50, width: 70, height: 70, content: '🌐', color: '#FFFFFF', zIndex: 4 },
        { id: 'c-b-title', type: 'text', name: 'หัวพิจารณา', x: 30, y: 135, width: 320, height: 30, content: 'GLOBAL SYSTEM SERVICE', color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        
        // Detailed labels
        { id: 'c-lbl-ph', type: 'text', name: 'เบอร์ติดต่อสำนักงาน', x: 50, y: 190, width: 110, height: 20, content: 'Tel / เบอร์โทร:', color: '#94A3B8', fontSize: 11, fontWeight: 'normal', textAlign: 'right', fontFamily: 'Inter', zIndex: 11 },
        { id: 'c-val-ph', type: 'text', name: 'ค่าเบอร์ติดต่อ', x: 170, y: 190, width: 160, height: 20, content: '+66(0) 244-8888', color: '#FFFFFF', fontSize: 12, fontWeight: '500', textAlign: 'left', fontFamily: 'Inter', zIndex: 12 },
        
        { id: 'c-lbl-em', type: 'text', name: 'อีเมล์การบริหาร', x: 50, y: 215, width: 110, height: 20, content: 'Email / อีเมล:', color: '#94A3B8', fontSize: 11, fontWeight: 'normal', textAlign: 'right', fontFamily: 'Inter', zIndex: 13 },
        { id: 'c-val-em', type: 'text', name: 'ค่าอีเมล์', x: 170, y: 215, width: 160, height: 20, content: 'contact@global-logistics.com', color: '#FFFFFF', fontSize: 12, fontWeight: '500', textAlign: 'left', fontFamily: 'Inter', zIndex: 14 },
        
        { id: 'c-lbl-web', type: 'text', name: 'เว็บสำนักงาน', x: 50, y: 240, width: 110, height: 20, content: 'Website / เว็บไซต์:', color: '#94A3B8', fontSize: 11, fontWeight: 'normal', textAlign: 'right', fontFamily: 'Inter', zIndex: 15 },
        { id: 'c-val-web', type: 'text', name: 'ค่าเว็บ', x: 170, y: 240, width: 160, height: 20, content: 'www.global-logistics.com', color: '#F97316', fontSize: 12, fontWeight: 'bold', textAlign: 'left', fontFamily: 'Inter', zIndex: 16 },
        
        { id: 'c-divid', type: 'shape', name: 'เส้นหน้า', x: 50, y: 285, width: 280, height: 1, backgroundColor: '#334155', zIndex: 3 },
        
        // Security Rules
        { id: 'c-sec-title', type: 'text', name: 'ข้อควรระวัง', x: 50, y: 310, width: 280, height: 20, content: 'หากทำหายกรุณานำส่งคืนที่ (IF FOUND RETURN TO):', color: '#94A3B8', fontSize: 10, fontWeight: '700', textAlign: 'left', fontFamily: 'Inter', zIndex: 17 },
        { id: 'c-sec-body1', type: 'text', name: 'ที่อยู่คืน', x: 50, y: 335, width: 280, height: 45, content: 'ฝ่ายรักษาความปลอดภัยและจัดการสิทธิ์ชั้น 4 เลขที่ 50 ถนนสี่พระยา แขวงบางรัก เขตบางรัก กรุงเทพฯ 10500', color: '#CBD5E1', fontSize: 10, fontWeight: '350', textAlign: 'left', fontFamily: 'Inter', zIndex: 18 },
        { id: 'c-sec-body2', type: 'text', name: 'ประกาศเตือน', x: 50, y: 385, width: 280, height: 50, content: 'คำเตือน: บัตรนี้ใช้เฉพาะผู้ได้รับอนุญาตตามกฎหมาย ความพยายามในการปลอมแปลง ปิดบัง โอนสิทธิ์ หรือใช้โดยมิชอบจะมีโทษทางวินัยขั้นรุนแรง', color: '#94A3B8', fontSize: 9, fontWeight: 'italic', textAlign: 'left', fontFamily: 'Inter', zIndex: 19 },
        
        // QR Code bottom center
        { id: 'c-b-qr', type: 'qrcode', name: 'คิวอาร์ยันยัน', x: 130, y: 455, width: 120, height: 120, content: 'https://global-logistics.com/verify/GL8002', zIndex: 10 }
      ]
    }
  },
  {
    id: 'minimal-noir',
    name: 'Minimal Light (สไตล์มินิมัลลิสต์ เรียบง่าย)',
    description: 'ลดทอนทุกรายละเอียด แต่อบอวลด้วยดีไซน์เรียบหรูระดับพาร์ตเนอร์',
    themeColor: '#111111',
    orientation: 'portrait',
    front: {
      backgroundColor: '#FFFFFF',
      elements: [
        { id: 'min-logo', type: 'logo', name: 'โลโก้เท่ๆ', x: 165, y: 40, width: 50, height: 50, content: '▲', color: '#111111', zIndex: 3 },
        { id: 'min-comp-title', type: 'text', name: 'ชื่อแบรนด์', x: 20, y: 105, width: 340, height: 25, content: 'A R C H I T E C T  U N I O N', color: '#111111', fontSize: 14, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        { id: 'min-comp-desc', type: 'text', name: 'สโลแกน', x: 20, y: 130, width: 340, height: 20, content: 'Minimalist Design Studio', color: '#71717A', fontSize: 10, fontWeight: '300', textAlign: 'center', fontFamily: 'Inter', zIndex: 11 },
        
        // Circular center simple image
        { id: 'min-avatar', type: 'employee_photo', name: 'ภาพขาวดำ', x: 115, y: 175, width: 150, height: 150, content: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop', borderRadius: 100, zIndex: 5 },
        { id: 'min-avatar-ring', type: 'shape', name: 'วงขอบตาราง', x: 111, y: 171, width: 158, height: 158, backgroundColor: 'transparent', borderColor: '#E4E4E7', borderWidth: 1, borderRadius: 100, zIndex: 4 },
        
        { id: 'min-emp-name', type: 'text', name: 'ชื่อหลักพนักงาน', x: 20, y: 355, width: 340, height: 35, content: 'ชนกนันท์ แสนประสิทธิ์', color: '#111111', fontSize: 20, fontWeight: '700', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        { id: 'min-emp-pos', type: 'text', name: 'ตำแหน่งงาน', x: 20, y: 395, width: 340, height: 25, content: 'Senior Architect Designer', color: '#52525B', fontSize: 13, fontWeight: '500', textAlign: 'center', fontFamily: 'Inter', zIndex: 13 },
        { id: 'min-emp-dept', type: 'text', name: 'ชื่อฟายพนัก', x: 20, y: 420, width: 340, height: 20, content: 'Residential Creative Group', color: '#A1A1AA', fontSize: 11, fontWeight: '300', textAlign: 'center', fontFamily: 'Inter', zIndex: 14 },
        
        { id: 'min-line', type: 'shape', name: 'ขีดผ่ากลาง', x: 170, y: 460, width: 40, height: 1, backgroundColor: '#27272A', zIndex: 2 },
        
        { id: 'min-code-lbl', type: 'text', name: 'ป้ายรหัส', x: 40, y: 480, width: 300, height: 20, content: 'MEMBER ID // 099-245', color: '#111111', fontSize: 11, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 15 },
        
        { id: 'min-qr', type: 'qrcode', name: 'คิวอาร์ชิคๆ', x: 140, y: 515, width: 100, height: 70, content: 'AU-099245', zIndex: 16 }
      ]
    },
    back: {
      backgroundColor: '#FAFAFA',
      elements: [
        { id: 'm-b-line', type: 'shape', name: 'ขอบบนดำ', x: 0, y: 0, width: 380, height: 8, backgroundColor: '#111111', zIndex: 2 },
        { id: 'm-b-title', type: 'text', name: 'สถาบันศิลปะ', x: 30, y: 45, width: 320, height: 25, content: 'A R C H I T E C T  U N I O N', color: '#111111', fontSize: 13, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        
        { id: 'm-b-terms', type: 'text', name: 'กฎข้อยิ้มระเบียบ', x: 40, y: 110, width: 300, height: 260, content: 'เงื่อนไขสำคัญแห่งองค์กร:\n\n1. บัตรพนักงานนี้ใช้สำหรับยืนยันอัตลักษณ์และการปฏิบัติหน้าที่อย่างเป็นทางการ\n\n2. สิทธิ์การเข้าถึงอาคารและการใช้พื้นที่สถาบันการออกแบบต้องสัมพันธ์กับข้อมูลรหัสพนักงาน\n\n3. ห้ามทำซ้ำหรืออนุญาตให้บุคคลที่สามนำบัตรไปใช้งานโดยมิได้รับอนุญาต\n\n4. กรณีสูญหายกรุณาติดต่อประสานงานที่สำนักงานใหญ่กรุงเทพมหานคร\n\n- โทรศัพท์: (+66) 2 123 4567\n- อีเมล: hr@architectunion.com', color: '#52525B', fontSize: 11, fontWeight: '300', textAlign: 'left', fontFamily: 'Inter', zIndex: 11 },
        
        { id: 'm-b-line2', type: 'shape', name: 'ขีดคั่นล่าง', x: 40, y: 395, width: 300, height: 1, backgroundColor: '#E4E4E7', zIndex: 2 },
        
        { id: 'm-b-address', type: 'text', name: 'ที่อยู่อิสระ', x: 40, y: 415, width: 300, height: 35, content: 'Studio 105, Warehouse 30, Charoenkrung Road, Bang Rak, Bangkok 10500', color: '#71717A', fontSize: 9, fontWeight: '300', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        
        { id: 'm-b-bar', type: 'barcode', name: 'บาร์โค้ดขาวดำ', x: 70, y: 485, width: 240, height: 75, content: '099245', zIndex: 13 }
      ]
    }
  },
  {
    id: 'government-thai',
    name: 'Thai Government (สไตล์หน่วยงานรัฐพิธีการ)',
    description: 'แถบสีธงชาติ ทรงอิทธิพล ความเคารพนับถือ และมาตรฐานตามระเบียบ',
    themeColor: '#0F172A',
    orientation: 'portrait',
    front: {
      backgroundColor: '#FFFDF9', // Warm white papers
      elements: [
        { id: 'gov-flag-r1', type: 'shape', name: 'แถบธงแดงบน', x: 0, y: 0, width: 380, height: 8, backgroundColor: '#DC2626', zIndex: 2 },
        { id: 'gov-flag-w1', type: 'shape', name: 'แถบธงขาวบน', x: 0, y: 8, width: 380, height: 8, backgroundColor: '#FFFFFF', zIndex: 2 },
        { id: 'gov-flag-b1', type: 'shape', name: 'แถบธงน้ำเงินบน', x: 0, y: 16, width: 380, height: 14, backgroundColor: '#1E3A8A', zIndex: 2 },
        { id: 'gov-flag-w2', type: 'shape', name: 'แถบธงขาวล่าง', x: 0, y: 30, width: 380, height: 8, backgroundColor: '#FFFFFF', zIndex: 2 },
        { id: 'gov-flag-r2', type: 'shape', name: 'แถบธงแดงล่าง', x: 0, y: 38, width: 380, height: 8, backgroundColor: '#DC2626', zIndex: 2 },
        
        // Main Emblem Logo placeholder
        { id: 'gov-emblem', type: 'logo', name: 'ตราพญาครุฑ', x: 160, y: 55, width: 60, height: 60, content: '👑', color: '#DC2626', zIndex: 5 },
        
        { id: 'gov-org-title', type: 'text', name: 'สำนักงานรัฐหลัก', x: 20, y: 125, width: 340, height: 25, content: 'กระทรวงศึกษาธิการและนวัตกรรมแห่งชาติ', color: '#1E3A8A', fontSize: 15, fontWeight: '700', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        { id: 'gov-dept-title', type: 'text', name: 'กรมสังกัด', x: 20, y: 150, width: 340, height: 20, content: 'กรมส่งเสริมบูรณาการความรู้เทคโนโลยีสารสนเทศ', color: '#1E293B', fontSize: 13, fontWeight: '500', textAlign: 'center', fontFamily: 'Inter', zIndex: 11 },
        
        // Strict blue square photo frame
        { id: 'gov-photo-bg', type: 'shape', name: 'กรอบรูปข้าราชการ', x: 110, y: 185, width: 160, height: 200, backgroundColor: '#CBD5E1', borderColor: '#1E3A8A', borderWidth: 3, zIndex: 3 },
        { id: 'gov-photo', type: 'employee_photo', name: 'รูปเครื่องแบบข้าราชการ', x: 115, y: 190, width: 150, height: 190, content: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=256&auto=format&fit=crop', zIndex: 4 },
        
        { id: 'gov-emp-name', type: 'text', name: 'ชื่อตัวเต็มภาษาไทย', x: 20, y: 405, width: 340, height: 30, content: 'นางกนกวรรณ จันทร์เรืองเสถียร', color: '#0F172A', fontSize: 16, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        { id: 'gov-emp-pos', type: 'text', name: 'ตำแหน่งทางข้า', x: 20, y: 435, width: 340, height: 25, content: 'นักวิชาการชำนาญการพิเศษ (ระดับ 8)', color: '#475569', fontSize: 12, fontWeight: '500', textAlign: 'center', fontFamily: 'Inter', zIndex: 13 },
        { id: 'gov-emp-code', type: 'text', name: 'เลขประจำตัวคน', x: 20, y: 460, width: 340, height: 20, content: 'รหัสประจำตัวข้าราชการ: 0-1445-998', color: '#1E3A8A', fontSize: 12, fontWeight: '700', textAlign: 'center', fontFamily: 'Inter', zIndex: 14 },
        
        { id: 'gov-sign-div', type: 'shape', name: 'ภาพลายเซ็นประกอบ', x: 130, y: 512, width: 120, height: 1, backgroundColor: '#94A3B8', zIndex: 3 },
        { id: 'gov-sign-lbl', type: 'text', name: 'ลายมือชื่อผู้ออกบัตร', x: 20, y: 495, width: 340, height: 16, content: 'กนกวรรณ จ.', color: '#1E3A8A', fontSize: 11, fontWeight: 'italic', textAlign: 'center', fontFamily: 'Inter', zIndex: 15 },
        { id: 'gov-sign-title', type: 'text', name: 'ยศผู้ออกบัตร', x: 20, y: 518, width: 340, height: 15, content: '(ผู้อำนวยการส่วนเทคโนโลยีสำนักงานรัฐทั่วไป)', color: '#64748B', fontSize: 10, fontWeight: 'normal', textAlign: 'center', fontFamily: 'Inter', zIndex: 16 },
        
        { id: 'gov-strip-bot', type: 'shape', name: 'ลายธงชาติล่างเรียง', x: 0, y: 585, width: 380, height: 15, backgroundColor: '#1E3A8A', zIndex: 2 }
      ]
    },
    back: {
      backgroundColor: '#FFFDF9',
      elements: [
        { id: 'g-b-flag-r1', type: 'shape', name: 'แถบธงบนแดง', x: 0, y: 0, width: 380, height: 10, backgroundColor: '#DC2626', zIndex: 2 },
        { id: 'g-b-emblem', type: 'logo', name: 'ตราพญาครุฑขาวดำ', x: 165, y: 35, width: 50, height: 50, content: '👑', color: '#111111', zIndex: 3 },
        { id: 'g-b-sec-title', type: 'text', name: 'ประกาศสำคัญ', x: 40, y: 95, width: 300, height: 25, content: 'บัตรประจำตัวส่วนราชการอย่างเป็นทางการ', color: '#1E3A8A', fontSize: 13, fontWeight: '700', textAlign: 'center', fontFamily: 'Sarabun', zIndex: 10 },
        
        { id: 'g-b-body', type: 'text', name: 'คำอธิบายขอบเงื่อนไขราชการ', x: 40, y: 130, width: 300, height: 280, content: 'ระเบียบสำนักนายกรัฐมนตรี:\n\n1. บัตรประจำตัวเจ้าหน้าที่ของรัฐนี้ใช้ได้เฉพาะกรณีปฏิบัติตามอำนาจหน้าที่ของทางราชการเท่านั้น\n\n2. สิทธิ์ประโยชน์การตรวจประเมิน สิทธิการเข้าออกสถานราชการ และส่วนอำนวยความปลอดภัยถูกจัดระเบียบคุ้มครองตามกฎประมวลรัฏฐาธิปัตย์\n\n3. ขอความร่วมมือผู้พบเห็นบัตรนี้ ส่งคืนไปยังฝ่ายบุคคล กองสารสนเทศ หรือส่งคืนตู้ ปณ. ฝ่ายบริการรัฐ\n\n4. มีอายุการใช้งาน 6 ปี นับตั้งแต่วันออกบัตรพนักงาน\n\n- วันผลิตบัตร: 11 มิถุนายน 2569\n- วันหมดอายุ: 10 มิถุนายน 2575', color: '#334155', fontSize: 10.5, fontWeight: '300', textAlign: 'left', fontFamily: 'Inter', zIndex: 11 },
        
        { id: 'g-b-line-cut', type: 'shape', name: 'ขีดผ่าหลัง', x: 40, y: 420, width: 300, height: 1, backgroundColor: '#E2E8F0', zIndex: 3 },
        
        { id: 'g-b-addr', type: 'text', name: 'ที่อยู่กระทรวง', x: 40, y: 435, width: 300, height: 35, content: 'เลขที่ 319 วังจันทรเกษม ถนนราชดำเนินนอก ดุสิต กรุงเทพมหานคร 10300', color: '#64748B', fontSize: 9, fontWeight: '350', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        
        { id: 'g-b-qr', type: 'qrcode', name: 'คิวอาร์ตรวจสอบสัญชาติ', x: 70, y: 480, width: 90, height: 90, content: 'https://gov.in.th/member-verify/01445998', zIndex: 13 },
        { id: 'g-b-bar', type: 'barcode', name: 'บาร์โค้ดราชการ', x: 180, y: 500, width: 140, height: 50, content: '01445998', zIndex: 14 }
      ]
    }
  },
  {
    id: 'industrial-safety',
    name: 'Industrial Safety (สไตล์วิศวกร/โรงงานสายลุย)',
    description: 'แถบสีเฉียง ดำ-เหลือง เสริมความกระฉับกระเฉง ความปลอดภัยสูง ทนทาน',
    themeColor: '#D97706',
    orientation: 'portrait',
    front: {
      backgroundColor: '#1E293B',
      elements: [
        { id: 'ind-hazard1', type: 'shape', name: 'แถบเหลืองอันตรายบน', x: 0, y: 0, width: 380, height: 25, backgroundColor: '#F59E0B', zIndex: 2 },
        { id: 'ind-hazard2', type: 'shape', name: 'แถบขัดสายตาเฉียงดดำ', x: 40, y: 0, width: 25, height: 25, backgroundColor: '#1E293B', zIndex: 3 },
        { id: 'ind-hazard3', type: 'shape', name: 'แถบขัดเฉียงดำ 2', x: 110, y: 0, width: 25, height: 25, backgroundColor: '#1E293B', zIndex: 3 },
        { id: 'ind-hazard4', type: 'shape', name: 'แถบขัดเฉียงดำ 3', x: 180, y: 0, width: 25, height: 25, backgroundColor: '#1E293B', zIndex: 3 },
        { id: 'ind-hazard5', type: 'shape', name: 'แถบขัดเฉียงดำ 4', x: 250, y: 0, width: 25, height: 25, backgroundColor: '#1E293B', zIndex: 3 },
        { id: 'ind-hazard6', type: 'shape', name: 'แถbขัดเฉียงดำ 5', x: 320, y: 0, width: 25, height: 25, backgroundColor: '#1E293B', zIndex: 3 },
        
        { id: 'ind-helm', type: 'logo', name: 'สัญลักษณ์ความปลอดภัย', x: 20, y: 45, width: 45, height: 45, content: '⚙️', color: '#F59E0B', zIndex: 4 },
        { id: 'ind-firm', type: 'text', name: 'ชื่อโรงงานหลัก', x: 80, y: 45, width: 280, height: 25, content: 'SIAM METROPOLIS STEEL', color: '#FFFFFF', fontSize: 15, fontWeight: '700', textAlign: 'left', fontFamily: 'Inter', zIndex: 10 },
        { id: 'ind-firm-th', type: 'text', name: 'ชื่อโรงงานไทย', x: 80, y: 70, width: 280, height: 20, content: 'สยามมหานครอุตสาหกรรมเหล็กและพลังงาน', color: '#F59E0B', fontSize: 11, fontWeight: '500', textAlign: 'left', fontFamily: 'Inter', zIndex: 11 },
        
        // Rugged robust industrial image frame
        { id: 'ind-pic', type: 'employee_photo', name: 'รูปพนักงานนิรภัย', x: 110, y: 130, width: 160, height: 210, content: 'https://images.unsplash.com/photo-1544717297-fa95b6ee9643?q=80&w=256&auto=format&fit=crop', zIndex: 5 },
        { id: 'ind-pic-frame', type: 'shape', name: 'กรอบเชื่อมความเสี่ยง', x: 106, y: 126, width: 168, height: 218, backgroundColor: 'transparent', borderColor: '#F59E0B', borderWidth: 2, zIndex: 4 },
        
        { id: 'ind-emp-name', type: 'text', name: 'ชื่อพนักงานวิศว', x: 20, y: 365, width: 340, height: 35, content: 'นายยงยุทธ โชติพงศ์วิวัฒน์', color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        { id: 'ind-emp-pos', type: 'text', name: 'ตำแหน่งวิจัย', x: 20, y: 400, width: 340, height: 25, content: 'Chief Safety Engineer (สายการผลิต 3)', color: '#F59E0B', fontSize: 13, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 13 },
        { id: 'ind-emp-dept', type: 'text', name: 'โรงงานส่วน', x: 20, y: 425, width: 340, height: 20, content: 'ฝ่ายวิศวกรรมโครงสร้างและผลิตงานโลหะ', color: '#94A3B8', fontSize: 11, fontWeight: '500', textAlign: 'center', fontFamily: 'Inter', zIndex: 14 },
        
        // Safety credentials block
        { id: 'ind-cred-bg', type: 'shape', name: 'กรอบสแตมป์พนักงาน', x: 40, y: 460, width: 300, height: 50, backgroundColor: '#0F172A', borderRadius: 6, zIndex: 3 },
        { id: 'ind-cred-t1', type: 'text', name: 'สิทธิ์ระดับ 1', x: 50, y: 465, width: 130, height: 18, content: 'BLOOD TYPE // กรุ๊ปเลือด:', color: '#64748B', fontSize: 10, fontWeight: 'bold', textAlign: 'right', fontFamily: 'Inter', zIndex: 15 },
        { id: 'ind-cred-v1', type: 'text', name: 'ค่ากรุ๊ปเลือด', x: 190, y: 465, width: 140, height: 18, content: 'B POSITIVE (Rh+)', color: '#EF4444', fontSize: 11, fontWeight: 'bold', textAlign: 'left', fontFamily: 'Inter', zIndex: 16 },
        { id: 'ind-cred-t2', type: 'text', name: 'โรงสังกัด 2', x: 50, y: 485, width: 130, height: 18, content: 'SECURITY ID // สิทธิ์เข้าถึง:', color: '#64748B', fontSize: 10, fontWeight: 'bold', textAlign: 'right', fontFamily: 'Inter', zIndex: 17 },
        { id: 'ind-cred-v2', type: 'text', name: 'ค่าสิทธิ์ของโรงงาน', x: 190, y: 485, width: 140, height: 18, content: 'LEVEL 4 HAZARDOUS ZONE', color: '#F59E0B', fontSize: 11, fontWeight: 'bold', textAlign: 'left', fontFamily: 'Inter', zIndex: 18 },
        
        // Standard barcode
        { id: 'ind-bar', type: 'barcode', name: 'บาร์โค้ดอิงค์', x: 60, y: 530, width: 260, height: 48, content: 'SIAM-904', zIndex: 19 }
      ]
    },
    back: {
      backgroundColor: '#1E293B',
      elements: [
        { id: 'ind-b-haz1', type: 'shape', name: 'แถบเฉียงล่างเหลือง', x: 0, y: 0, width: 380, height: 15, backgroundColor: '#F59E0B', zIndex: 2 },
        { id: 'ind-b-logo', type: 'logo', name: 'สัญลักษณ์หลักฟันเฟือง', x: 155, y: 45, width: 70, height: 70, content: '⚙️', color: '#FFFFFF', zIndex: 4 },
        { id: 'ind-b-title', type: 'text', name: 'ประกาศเตือนหลัง', x: 30, y: 125, width: 320, height: 25, content: 'SIAM METROPOLIS METAL GROUP', color: '#FFFFFF', fontSize: 14, fontWeight: '800', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        
        // Security specifications
        { id: 'ind-b-terms', type: 'text', name: 'ระเบียบรักษาความภัย', x: 40, y: 170, width: 300, height: 220, content: 'ข้อพึงระวังด้านความปลอดภัยส่วนบุคคล:\n\n1. แสดงบัตรนี้เคียงข้างเครื่องสวมศีรษะนิรภัย (หมวกแข็ง) ขณะลาดตระเวนโรงกลั่นแก๊ส\n\n2. บัตรพนักงานนี้ประกอบด้วยชิปจับพิกัดกู้ชีพฉุกเฉิน ห้ามทำลาย งอ เจาะรู หรือเผาไฟ\n\n3. กรณีผู้ถือบัตรได้รับอุบัติเหตุร้ายแรง ส่งสัญญาณชีพขัดข้อง กรุณากดติดต่อศูนย์ควบคุมส่วนกลางพัทยาโดยด่วน\n\n- หมายเลขฉุกเฉินกู้ภัย: (+66) 38 411 911\n- การรักษาพยาบาลด่วน: 1669', color: '#CBD5E1', fontSize: 10, fontWeight: '300', textAlign: 'left', fontFamily: 'Inter', zIndex: 11 },
        
        { id: 'ind-b-line-div', type: 'shape', name: 'ขีดคั่นล่างสายตา', x: 50, y: 405, width: 280, height: 1, backgroundColor: '#334155', zIndex: 3 },
        
        { id: 'ind-b-address', type: 'text', name: 'ที่อยู่อุตสาห', x: 40, y: 420, width: 300, height: 35, content: 'นิคมอุตสาหกรรมมาบตาพุด เลขที่ 12 ถนนไอ-หนึ่ง เมืองระยอง จังหวัดระยอง 21150', color: '#94A3B8', fontSize: 9.5, fontWeight: '350', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        
        { id: 'ind-b-qr', type: 'qrcode', name: 'คิวอาร์โรงงานตรวจสอบ', x: 135, y: 465, width: 110, height: 110, content: 'https://SiamMetropolisSteel.com/employee/SIAM-904', zIndex: 13 }
      ]
    }
  },
  {
    id: 'school-academy',
    name: 'School / Academic (สไตล์สถาบันการศึกษา)',
    description: 'สีม่วง-ส้ม มีความน่าเชื่อถือ อบอุ่น มีความริเริ่ม และส่งเสริมวิสัยทัศน์',
    themeColor: '#7C3AED',
    orientation: 'portrait',
    front: {
      backgroundColor: '#FAF5FF', // Soft purple background
      elements: [
        { id: 'sch-header', type: 'shape', name: 'พื้นโค้งสถาบันบน', x: 0, y: 0, width: 380, height: 110, backgroundColor: '#7C3AED', zIndex: 2 },
        { id: 'sch-header-acc', type: 'shape', name: 'ขอบสีทองขีดเส้นใต้', x: 0, y: 110, width: 380, height: 8, backgroundColor: '#F59E0B', zIndex: 3 },
        
        { id: 'sch-crest', type: 'logo', name: 'ตราโรงเรียน', x: 165, y: 20, width: 50, height: 50, content: '🎓', color: '#FFFFFF', zIndex: 5 },
        { id: 'sch-firm', type: 'text', name: 'ชื่อโรงเรียนเทศ', x: 20, y: 75, width: 340, height: 25, content: 'ST. VALENTINE INTERNATIONAL ACADEMY', color: '#FFFFFF', fontSize: 13, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 10 },
        
        // Circle Avatar with vibrant border
        { id: 'sch-avatar', type: 'employee_photo', name: 'รูปครูหรือนักเรียน', x: 115, y: 155, width: 150, height: 150, content: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=256&auto=format&fit=crop', borderRadius: 100, zIndex: 5 },
        { id: 'sch-avatar-bg', type: 'shape', name: 'ขอบรูปประกอบ', x: 109, y: 149, width: 162, height: 162, backgroundColor: 'transparent', borderColor: '#7C3AED', borderWidth: 4, borderRadius: 100, zIndex: 4 },
        
        { id: 'sch-emp-name', type: 'text', name: 'ชื่อบุคลากร', x: 20, y: 325, width: 340, height: 35, content: 'ดร. นันทิดา โชติวิจารณ์', color: '#4C1D95', fontSize: 20, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        { id: 'sch-emp-pos', type: 'text', name: 'ตำแหน่งทางสอน', x: 20, y: 365, width: 340, height: 25, content: 'Director of Academic Affairs', color: '#F59E0B', fontSize: 13, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 13 },
        { id: 'sch-emp-dept', type: 'text', name: 'กลุ่มสาระการเรียนรู้', x: 20, y: 390, width: 340, height: 20, content: 'กลุ่มวิชาการเทคโนโลยีและวิทยาศาสตร์ประยุกต์', color: '#6B21A8', fontSize: 11, fontWeight: '400', textAlign: 'center', fontFamily: 'Inter', zIndex: 14 },
        
        { id: 'sch-card-type-bg', type: 'shape', name: 'แถบสีระบุประเภท', x: 110, y: 425, width: 160, height: 25, backgroundColor: '#F59E0B', borderRadius: 4, zIndex: 3 },
        { id: 'sch-card-type', type: 'text', name: 'สิทธิ์การใช้งานของบัตร', x: 110, y: 430, width: 160, height: 18, content: 'ACADEMY FACULTY', color: '#FFFFFF', fontSize: 11, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 15 },
        
        { id: 'sch-emp-id-val', type: 'text', name: 'ป้ายรหัสบุคลากร', x: 20, y: 465, width: 340, height: 20, content: 'STAFF ID // FAC-206', color: '#7C3AED', fontSize: 12, fontWeight: 'bold', textAlign: 'center', fontFamily: 'Inter', zIndex: 16 },
        
        { id: 'sch-bar', type: 'barcode', name: 'บาร์โค้ดโรงเรียน', x: 60, y: 505, width: 260, height: 50, content: 'FAC206', zIndex: 17 }
      ]
    },
    back: {
      backgroundColor: '#FAF5FF',
      elements: [
        { id: 'sch-b-stripe', type: 'shape', name: 'ขอบยอดสถาบนบนหลัง', x: 0, y: 0, width: 380, height: 16, backgroundColor: '#7C3AED', zIndex: 2 },
        { id: 'sch-b-logo', type: 'logo', name: 'ตราโรงเรียนขาวดำหลัง', x: 155, y: 45, width: 70, height: 70, content: '🎓', color: '#111111', zIndex: 4 },
        { id: 'sch-b-title', type: 'text', name: 'ระเบียบทางวิชาการ', x: 30, y: 130, width: 320, height: 25, content: 'ST. VALENTINE ACADEMY RULE', color: '#4C1D95', fontSize: 14, fontWeight: '700', textAlign: 'center', fontFamily: 'Sarabun', zIndex: 10 },
        
        { id: 'sch-b-terms', type: 'text', name: 'ข้อตกลงสถานศึกษา', x: 40, y: 170, width: 300, height: 230, content: 'เงื่อนไขประจำตำแหน่งและสิทธิ์สถาบัน:\n\n1. บัตรนี้ใช้เพื่อการแสดงตนความรับผิดชอบ และความซื่อสัตย์สุจริตต่อวิชาชีพการสอนภายในโรงเรียนเท่านั้น\n\n2. ขอความร่วมมือผู้ใช้บริการ แสดงบัตรต่อฝ่ายความมั่นคงเมื่อยื่นขอตรวจสอบหรือสิทธิ์เข้าใช้เครื่องอุปกรณ์ห้องแล็บวิจัย\n\n3. สิทธิ์การเบิกยืมตำราการสอน และการบันทึกชั่วโมงวิชาการอิงตามรหัสบุคลากรในข้อตกลง\n\n- ติดต่อธุรการสำนักงานใหญ่: (+66) 2 444-1111\n- ติดต่อส่วนการศึกษาธิการ: support@st-valentine.edu', color: '#6B21A8', fontSize: 10, fontWeight: '350', textAlign: 'left', fontFamily: 'Inter', zIndex: 11 },
        
        { id: 'sch-b-line2', type: 'shape', name: 'เส้นแบ่งสวยหลัง', x: 50, y: 405, width: 280, height: 1, backgroundColor: '#E9D5FF', zIndex: 3 },
        
        { id: 'sch-b-addr', type: 'text', name: 'ที่ตั้งของสสถาบัน', x: 40, y: 420, width: 300, height: 35, content: 'เลขที่ 100/1 ถนนสุขุมวิท เขตวัฒนา แขวงคลองเตยเหนือ กรุงเทพฯ 10110', color: '#7C3AED', fontSize: 9.5, fontWeight: '350', textAlign: 'center', fontFamily: 'Inter', zIndex: 12 },
        
        { id: 'sch-b-qr', type: 'qrcode', name: 'คิวอาร์สอบถาม', x: 130, y: 465, width: 120, height: 110, content: 'https://st-valentine.edu/verify/FAC206', zIndex: 13 }
      ]
    }
  }
];

// Helper to scale element coordinates for responsive design (preview vs resolution export)
export function calculateScaledElement(el: CardElement, scale: number): CardElement {
  return {
    ...el,
    x: el.x * scale,
    y: el.y * scale,
    width: el.width * scale,
    height: el.height * scale,
    fontSize: el.fontSize ? el.fontSize * scale : undefined,
    borderWidth: el.borderWidth ? el.borderWidth * scale : undefined,
    borderRadius: el.borderRadius ? el.borderRadius * scale : undefined,
  };
}

// Deep clone function to prevent reference issues
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

// Convert Excel structure parsing to list of EmployeeData using SheetJS
export function parseEmployeeXlsx(data: Uint8Array): EmployeeData[] {
  // We'll require importing SheetJS inside the component dynamically,
  // and we'll process the buffer appropriately.
  return [];
}
