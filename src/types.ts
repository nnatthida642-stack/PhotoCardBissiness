/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ElementType = 'text' | 'image' | 'shape' | 'qrcode' | 'barcode' | 'employee_photo' | 'logo';

export type ShapeType = 'rectangle' | 'circle' | 'triangle' | 'horizontal-line' | 'vertical-line';

export interface CardElement {
  id: string;
  type: ElementType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  content?: string; // Text string, Image source (base64/URL), or text encoded in QR/barcode
  color?: string; // Text color, shape stroke color
  backgroundColor?: string; // Shape fill, background blocks
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold' | '300' | '500' | '700' | '350' | '800' | string;
  fontStyle?: 'normal' | 'italic' | string;
  textAlign?: 'left' | 'center' | 'right' | string;
  opacity?: number;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  zIndex: number;
  isLocked?: boolean;
}

export type CardSizePreset = 'cr80' | 'thai-company' | 'custom';

export interface CardSize {
  id: CardSizePreset;
  name: string;
  widthCm: number;
  heightCm: number;
  widthPx: number; // For canvas render
  heightPx: number; // For canvas render
}

export type LayoutOrientation = 'portrait' | 'landscape';

export interface CardSideDesign {
  backgroundColor: string;
  backgroundImage?: string;
  elements: CardElement[];
}

export interface EmployeeData {
  id: string;
  employeeCode: string;
  name: string;
  position: string;
  department: string;
  phone?: string;
  email?: string;
  startDate?: string;
  photo?: string; // photo base64 or source

  // Company and Badge details
  companyAddress?: string;      // ที่อยู่บริษัท (สำหรับส่งคืนกรณีทำหาย)
  cardConditions?: string;      // เงื่อนไขการใช้บัตร / ข้อบังคับเบื้องต้น
  companyContact?: string;      // ช่องทางติดต่อบริษัท
  rfidCode?: string;            // รหัสแถบแม่เหล็ก หรือ ชิป RFID/NFC

  // System Storage records
  workHistory?: string;         // ประวัติการทำงาน
  contractType?: string;        // สัญญาจ้างประเภทต่างๆ
  idVerified?: boolean;         // จัดเก็บสำเนาบัตรประชาชนเรียบร้อยแล้ว
}

export interface EmployeeIDCard {
  id: string;
  name: string; // Name of this design project or template
  sizePreset: CardSizePreset;
  customWidthCm?: number;
  customHeightCm?: number;
  orientation: LayoutOrientation;
  themeColor: string;
  front: CardSideDesign;
  back: CardSideDesign;
}

export interface DragState {
  elementId: string;
  startX: number;
  startY: number;
  startElementX: number;
  startElementY: number;
  isDragging: boolean;
}

export interface ResizeState {
  elementId: string;
  direction: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
  startX: number;
  startY: number;
  startElementX: number;
  startElementY: number;
  startElementW: number;
  startElementH: number;
  isResizing: boolean;
}

export interface CardTemplate {
  id: string;
  name: string;
  description: string;
  themeColor: string;
  orientation: LayoutOrientation;
  front: CardSideDesign;
  back: CardSideDesign;
  previewUrl?: string;
}
