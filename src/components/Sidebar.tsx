/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  CreditCard, 
  User, 
  Upload, 
  FileSpreadsheet, 
  Plus, 
  Trash2, 
  RotateCw, 
  Maximize2, 
  UserSquare, 
  Image as ImageIcon,
  Smile,
  Shield,
  Briefcase,
  HelpCircle,
  Hash,
  Sliders,
  Crop,
  Sparkles,
  RefreshCw,
  Layout,
  Layers,
  ChevronRight
} from 'lucide-react';
import { PREDEFINED_TEMPLATES, CARD_SIZES } from '../utils';
import { CardTemplate, EmployeeData, CardSizePreset, LayoutOrientation, CardElement } from '../types';
import * as XLSX from 'xlsx';

interface SidebarProps {
  activeTemplateId: string;
  onSelectTemplate: (template: CardTemplate) => void;
  employeeData: EmployeeData;
  onUpdateEmployee: (updated: Partial<EmployeeData>) => void;
  orientation: LayoutOrientation;
  onChangeOrientation: (orientation: LayoutOrientation) => void;
  sizePreset: CardSizePreset;
  onChangeSizePreset: (preset: CardSizePreset) => void;
  customSize: { widthCm: number; heightCm: number };
  onChangeCustomSize: (widthCm: number, heightCm: number) => void;
  onAddCustomElement: (type: 'text' | 'shape', subType?: string) => void;
  onUploadBatch: (records: EmployeeData[]) => void;
  batchRecords: EmployeeData[];
  onSelectBatchRecord: (record: EmployeeData) => void;
  activeBatchIndex: number | null;
}

export default function Sidebar({
  activeTemplateId,
  onSelectTemplate,
  employeeData,
  onUpdateEmployee,
  orientation,
  onChangeOrientation,
  sizePreset,
  onChangeSizePreset,
  customSize,
  onChangeCustomSize,
  onAddCustomElement,
  onUploadBatch,
  batchRecords,
  onSelectBatchRecord,
  activeBatchIndex
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<'templates' | 'info' | 'photo' | 'elements' | 'batch'>('templates');
  
  // Crop & Adjust Local States (Translating offsets cleanly to parent)
  const [photoZoom, setPhotoZoom] = useState<number>(100);
  const [photoRotate, setPhotoRotate] = useState<number>(0);
  const [photoX, setPhotoX] = useState<number>(0);
  const [photoY, setPhotoY] = useState<number>(0);
  const [isRemovingBg, setIsRemovingBg] = useState<boolean>(false);
  const [bgRemoveThreshold, setBgRemoveThreshold] = useState<number>(30);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Parse Excel spreadsheet
  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const data = XLSX.utils.sheet_to_json(worksheet) as any[];

        // Map column details neatly
        const mapped: EmployeeData[] = data.map((row, index) => {
          // Align columns regardless of case
          const id = String(row.EmployeeID || row.employeeId || row['รหัสพนักงาน'] || `EMP-${1000 + index}`);
          const name = String(row.Name || row.name || row['ชื่อ'] || row['ชื่อ-นามสกุล'] || `พนักงาน ${index + 1}`);
          const position = String(row.Position || row.position || row['ตำแหน่ง'] || 'พนักงานองค์กร');
          const department = String(row.Department || row.department || row['แผนก'] || 'ฝ่ายปฏิบัติการ');
          const phone = String(row.Phone || row.phone || row['เบอร์โทร'] || '');
          const email = String(row.Email || row.email || row['อีเมล'] || '');
          const startDate = String(row.StartDate || row.startDate || row['วันที่เริ่มงาน'] || '');
          const photo = row.PhotoURL || row.Photo || row.photoUrl || row['รูปภาพ'] || '';

          return {
            id,
            employeeCode: id,
            name,
            position,
            department,
            phone,
            email,
            startDate,
            photo: photo ? photo : undefined
          };
        });

        if (mapped.length > 0) {
          onUploadBatch(mapped);
          // Set first record as active designer preview
          onSelectBatchRecord(mapped[0]);
        }
      } catch (err) {
        alert('เกิดข้อผิดพลาดในการอ่านไฟล์ระบบเอ็กเซล กรุณาตรวจสอบหัวคอลัมน์คริตคอล');
      }
    };
    reader.readAsBinaryString(file);
  };

  // Convert uploaded image file directly to base64
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>, target: 'photo' | 'logo') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result && typeof reader.result === 'string') {
        if (target === 'photo') {
          onUpdateEmployee({ photo: reader.result });
          // Reset crop sliders
          setPhotoZoom(100);
          setPhotoRotate(0);
          setPhotoX(0);
          setPhotoY(0);
        } else {
          // It's a company logo
          onUpdateEmployee({ phone: reader.result }); // temporarily store corporate logos or link them
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Advanced client-side background subtraction tool (Luminosity Key extraction)
  const handleAutoRemoveBackground = () => {
    if (!employeeData.photo) return;
    setIsRemovingBg(true);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;

      // Sample upper-left corner back-pixel color as ambient background base
      const rTarget = data[0];
      const gTarget = data[1];
      const bTarget = data[2];

      const threshold = bgRemoveThreshold;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // Euclidean color distance calculation
        const dist = Math.sqrt(
          Math.pow(r - rTarget, 2) +
          Math.pow(g - gTarget, 2) +
          Math.pow(b - bTarget, 2)
        );

        if (dist < threshold || (r > 200 && g > 200 && b > 200 && threshold > 20)) {
          data[i + 3] = 0; // Set Alpha transparent
        }
      }

      ctx.putImageData(imgData, 0, 0);
      onUpdateEmployee({ photo: canvas.toDataURL('image/png') });
      setIsRemovingBg(false);
    };
    img.src = employeeData.photo;
  };

  // Trigger crop offsets on real-time preview (translates changes directly to scale transforms on active layers)
  const applyCropModifications = (zoom: number, rotate: number, x: number, y: number) => {
    setPhotoZoom(zoom);
    setPhotoRotate(rotate);
    setPhotoX(x);
    setPhotoY(y);

    // Let the parent know or bind this directly to custom CSS transform styling on the Photo layer!
    // Using custom states makes layout-editing super smooth without lag.
    onUpdateEmployee({
      // We encode custom offsets inside metadata or append query flags for standard canvas crop
      // We will read these values straight onto Canvas preview!
      startDate: `${zoom}_${rotate}_${x}_${y}` // startdate temporary metadata block or standard field mapper
    });
  };

  return (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-80 shrink-0 md:w-96 select-none" id="designer-sidebar-panel">
      {/* Tab Switchers */}
      <div className="flex border-b border-slate-200 bg-slate-50 overflow-x-auto scrollbar-none" id="sidebar-tab-row">
        {[
          { id: 'templates', label: 'แม่แบบบัตร', icon: Layout },
          { id: 'info', label: 'ข้อมูลบัตร', icon: User },
          { id: 'photo', label: 'ปรับรูป/ครอป', icon: Sliders },
          { id: 'elements', label: 'เครื่องมือเพิ่ม', icon: Plus },
          { id: 'batch', label: 'สร้างกลุ่ม Excel', icon: FileSpreadsheet },
        ].map((tab) => {
          const IconComponent = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 text-[11px] font-medium border-b-2 shrink-0 flex-1 min-w-[70px] cursor-pointer transition-all duration-200 ${
                isActive 
                  ? 'border-blue-600 text-blue-600 bg-white' 
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
              id={`tab-btn-${tab.id}`}
            >
              <IconComponent className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5" id="sidebar-scrollable-content">
        
        {/* TAB 1: TEMPLATES */}
        {activeTab === 'templates' && (
          <div className="space-y-4 transition-all duration-300" id="panel-templates">
            <div className="bg-blue-50 text-blue-800 p-3.5 rounded-xl border border-blue-100 space-y-1">
              <h4 className="text-sm font-bold flex items-center gap-1.5">
                <Layout className="w-4 h-4" /> เลือกแม่แบบดีไซน์
              </h4>
              <p className="text-[11px] leading-relaxed opacity-90">
                คุณสามารถเลือกแม่แบบเริ่มต้นเพื่อการดีไซน์บัตรที่รวดเร็วสวยงาม ระบบจะจัดแถบสีและองค์ประกอบให้อัตโนมัติ
              </p>
            </div>

            {/* Standard Specifications selectors */}
            <div className="space-y-3.5 pt-1 border-t border-slate-150">
              <h4 className="text-xs font-bold text-slate-800 tracking-wider uppercase">การตั้งค่าขนาดบัตรและแนว</h4>
              
              <div className="grid grid-cols-2 gap-2" id="toggle-orientation">
                <button
                  type="button"
                  onClick={() => onChangeOrientation('portrait')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all cursor-pointer ${
                    orientation === 'portrait'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-100'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  แนวตั้ง (Portrait)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOrientation('landscape')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all cursor-pointer ${
                    orientation === 'landscape'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-100'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  แนวนอน (Landscape)
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase">ขนาดและมาตรฐานเซาะบัตร</label>
                <select
                  value={sizePreset}
                  onChange={(e) => onChangeSizePreset(e.target.value as CardSizePreset)}
                  className="w-full text-xs py-2 px-2.5 rounded-lg border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                >
                  {CARD_SIZES.map((size) => (
                    <option key={size.id} value={size.id}>
                      {size.name}
                    </option>
                  ))}
                </select>
              </div>

              {sizePreset === 'custom' && (
                <div className="grid grid-cols-2 gap-2 py-1.5 px-2 bg-slate-50 rounded-xl border border-slate-100">
                  <div>
                    <label className="text-[10px] text-slate-500">ความกว้าง (ซม.)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={customSize.widthCm}
                      onChange={(e) => onChangeCustomSize(parseFloat(e.target.value) || 5.5, customSize.heightCm)}
                      className="w-full text-xs py-1 px-2 border rounded bg-white text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">ความสูง (ซม.)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={customSize.heightCm}
                      onChange={(e) => onChangeCustomSize(customSize.widthCm, parseFloat(e.target.value) || 9.5)}
                      className="w-full text-xs py-1 px-2 border rounded bg-white text-center"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Template Thumbnails list */}
            <div className="space-y-3 pt-3 border-t border-slate-150" id="list-templates">
              <h4 className="text-xs font-bold text-slate-800 tracking-wider uppercase">รายการแม่แบบแนะนำ</h4>
              <div className="space-y-2.5">
                {PREDEFINED_TEMPLATES.map((tpl) => {
                  const isActive = activeTemplateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      onClick={() => onSelectTemplate(tpl)}
                      className={`group relative p-3 rounded-xl border cursor-pointer transition-all duration-300 ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-500/30'
                          : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-10 h-10 rounded-lg flex items-center justify-center text-lg shadow-sm font-bold text-white shrink-0"
                          style={{ backgroundColor: tpl.themeColor }}
                        >
                          {tpl.name[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h5 className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">{tpl.name}</h5>
                          <p className="text-[10px] text-slate-500 mt-0.5 truncate">{tpl.description}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                      
                      {isActive && (
                        <div className="absolute top-2 right-2 flex fill-blue-600 text-blue-600 bg-blue-100 text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                          ใช้งานอยู่
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EMPLOYEE DETAILS FORM */}
        {activeTab === 'info' && (
          <div className="space-y-4 transition-all duration-300" id="panel-employee-info">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center gap-2.5">
              <UserSquare className="w-5 h-5 text-blue-600 shrink-0" />
              <div>
                <h5 className="text-xs font-bold text-slate-800">กรอกข้อมูลผู้ถือบัตร</h5>
                <p className="text-[10px] text-slate-500">แก้ไขข้อความเพื่อแสดงผลบนบัตรแบบเรียลไทม์</p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <Smile className="w-3.5 h-3.5 text-blue-600" /> ชื่อ-นามสกุลพนักงาน
                </label>
                <input
                  type="text"
                  value={employeeData.name}
                  onChange={(e) => onUpdateEmployee({ name: e.target.value })}
                  placeholder="เช่น สมชาย มีความสุข"
                  className="w-full text-xs py-2 px-3 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                  id="inp-emp-name"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-blue-600" /> ตำแหน่ง (Position)
                </label>
                <input
                  type="text"
                  value={employeeData.position}
                  onChange={(e) => onUpdateEmployee({ position: e.target.value })}
                  placeholder="เช่น Senior Developer"
                  className="w-full text-xs py-2 px-3 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                  id="inp-emp-position"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-blue-600" /> แผนก / สังกัด (Department)
                </label>
                <input
                  type="text"
                  value={employeeData.department}
                  onChange={(e) => onUpdateEmployee({ department: e.target.value })}
                  placeholder="เช่น ฝ่ายพัฒนาระบบเทคโนโลยี"
                  className="w-full text-xs py-2 px-3 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                  id="inp-emp-department"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-blue-600" /> รหัสประจำตัวพนักงาน / ID Code
                </label>
                <input
                  type="text"
                  value={employeeData.employeeCode}
                  onChange={(e) => onUpdateEmployee({ employeeCode: e.target.value })}
                  placeholder="เช่น TH-99446"
                  className="w-full text-xs py-2 px-3 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                  id="inp-emp-code"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">เบอร์โทรศัพท์</label>
                  <input
                    type="text"
                    value={employeeData.phone || ''}
                    onChange={(e) => onUpdateEmployee({ phone: e.target.value })}
                    placeholder="089-994-4645"
                    className="w-full text-xs py-2 px-2.5 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">อีเมลพนักงาน</label>
                  <input
                    type="email"
                    value={employeeData.email || ''}
                    onChange={(e) => onUpdateEmployee({ email: e.target.value })}
                    placeholder="name@corp.th"
                    className="w-full text-xs py-2 px-2.5 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                  />
                </div>
              </div>

              <div className="bg-amber-50 text-amber-900 leading-snug p-3 rounded-xl text-[10px] border border-amber-150">
                ⚠️ <span className="font-bold">เคล็ดลับการพิมพ์:</span> องค์ประกอบรหัสและบาร์โค้ดหน้าบัตรจะอ้างอิงข้อมูล "รหัสของพนักงาน" โดยตรง
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PHOTO CROPPING & BG REMOVAL SLIDERS */}
        {activeTab === 'photo' && (
          <div className="space-y-4 transition-all duration-300" id="panel-photo-adjust">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">อัปโหลดรูปภาพพนักงาน</label>
              
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-350 hover:border-blue-500 bg-slate-50 hover:bg-slate-100 rounded-xl p-4 text-center cursor-pointer transition-all flex flex-col items-center gap-1.5"
              >
                <Upload className="w-6 h-6 text-slate-400" />
                <span className="text-xs font-bold text-slate-600">คลิกเพื่ออัปโหลดรหัสรูปภาพ</span>
                <span className="text-[10px] text-slate-500">รองรับไฟล์ PNG, JPG หรือ WEBP</span>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => handleImageFileChange(e, 'photo')}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            </div>

            {employeeData.photo && (
              <div className="space-y-4 pt-3 border-t border-slate-150">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Crop className="w-3.5 h-3.5 text-blue-600" /> เครื่องมือปรับกรอบครอปรูป
                  </span>
                  <button
                    onClick={() => {
                      setPhotoZoom(100);
                      setPhotoRotate(0);
                      setPhotoX(0);
                      setPhotoY(0);
                      applyCropModifications(100, 0, 0, 0);
                    }}
                    className="text-[10px] text-red-600 font-bold hover:underline cursor-pointer"
                  >
                    รีเซ็ตหลัก
                  </button>
                </div>

                {/* Cropping sliders */}
                <div className="space-y-3 bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>ขนาดซูม (Zoom)</span>
                      <span className="font-bold">{photoZoom}%</span>
                    </div>
                    <input
                      type="range"
                      min="50"
                      max="300"
                      value={photoZoom}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        applyCropModifications(val, photoRotate, photoX, photoY);
                      }}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>การหมุน (Rotate)</span>
                      <span className="font-bold">{photoRotate}°</span>
                    </div>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={photoRotate}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        applyCropModifications(photoZoom, val, photoX, photoY);
                      }}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>เลื่อนขวา-ซ้าย (Offset X)</span>
                      <span className="font-bold">{photoX}px</span>
                    </div>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={photoX}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        applyCropModifications(photoZoom, photoRotate, val, photoY);
                      }}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>เลื่อนบน-ล่าง (Offset Y)</span>
                      <span className="font-bold">{photoY}px</span>
                    </div>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={photoY}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        applyCropModifications(photoZoom, photoRotate, photoX, val);
                      }}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                </div>

                {/* AI / Client-side background removal tool */}
                <div className="space-y-3 pt-3 border-t border-slate-150">
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> เครื่องมือลบพื้นหลังพรีเมียม
                  </h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    ระบบจะใช้ระบบตรวจสอบเม็ดพิกเซลสีพื้นหลังที่อยู่ขอบบัตร และทำการตัดสีเพื่อทำให้โปร่งใส
                  </p>
                  
                  <div className="space-y-2 bg-amber-50/50 p-3 rounded-xl border border-amber-100">
                    <div className="flex justify-between text-[11px] text-amber-900">
                      <span>ความเข้มการตัดสี (Threshold)</span>
                      <span className="font-bold">{bgRemoveThreshold}</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={bgRemoveThreshold}
                      onChange={(e) => setBgRemoveThreshold(parseInt(e.target.value))}
                      className="w-full h-1 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                    />
                    
                    <button
                      type="button"
                      disabled={isRemovingBg}
                      onClick={handleAutoRemoveBackground}
                      className="w-full mt-1.5 py-2 px-3 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white font-bold text-xs rounded-lg shadow transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isRemovingBg ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          กำลังตัดสีพื้นหลัง...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          ลบพื้นหลังอัตโนมัติ (Remove Background)
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ADD ELEMENTS */}
        {activeTab === 'elements' && (
          <div className="space-y-4 transition-all duration-300" id="panel-elements-toolkit">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <h5 className="text-xs font-bold text-slate-800 flex items-center gap-1">
                <Plus className="w-4 h-4 text-blue-600" /> กล่องเครื่องมือปรับแต่งบัตร
              </h5>
              <p className="text-[10px] text-slate-500 leading-relaxed mt-0.5">
                เลือกคลิกเพื่อเพิ่มชิ้นงานข้อความอิสระ หรือรูปทรงตกแต่งและนำมาลากจัดแนวได้ตามต้องการ
              </p>
            </div>

            <div className="space-y-3">
              <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">องค์ประกอบประเภทข้อความ</h5>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onAddCustomElement('text', 'heading')}
                  className="p-3 text-left border border-slate-200 hover:border-blue-500 hover:bg-blue-50 rounded-xl transition-all cursor-pointer space-y-1 group"
                >
                  <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600">พาดหัวขนาดใหญ่</p>
                  <p className="text-[9px] text-slate-500">สำหรับชื่อบริษัท / ส่วนหัว</p>
                </button>
                <button
                  type="button"
                  onClick={() => onAddCustomElement('text', 'sub-heading')}
                  className="p-3 text-left border border-slate-200 hover:border-blue-500 hover:bg-blue-50 rounded-xl transition-all cursor-pointer space-y-1 group"
                >
                  <p className="text-xs font-semibold text-slate-700 group-hover:text-blue-600">หัวข้อรอง</p>
                  <p className="text-[9px] text-slate-500">สำหรับคำอธิบาย / รหัสผ่าน</p>
                </button>
                <button
                  type="button"
                  onClick={() => onAddCustomElement('text', 'body')}
                  className="p-3 text-left border border-slate-200 hover:border-blue-500 hover:bg-blue-50 rounded-xl transition-all cursor-pointer col-span-2 space-y-1 group"
                >
                  <p className="text-xs font-medium text-slate-600 group-hover:text-blue-600">ข้อความเนื้อหาอธิบายอิสระ</p>
                  <p className="text-[9px] text-slate-500">กรอกกฎระเบียบ เบอร์ติดต่อฉุกเฉิน หรือรายละเอียดการเข้ารักษาความปลอดภัย</p>
                </button>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-150">
              <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">องค์ประกอบประเภทรูปทรงตกแต่ง</h5>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onAddCustomElement('shape', 'rectangle')}
                  className="p-2 border border-slate-200 hover:border-blue-500 hover:bg-blue-50 rounded-lg text-center cursor-pointer transition-all flex flex-col items-center gap-1 group"
                >
                  <div className="w-8 h-5 bg-slate-300 rounded border border-slate-400 group-hover:bg-blue-400 group-hover:border-blue-500" />
                  <span className="text-[10px] font-medium text-slate-700">สี่เหลี่ยม</span>
                </button>

                <button
                  type="button"
                  onClick={() => onAddCustomElement('shape', 'circle')}
                  className="p-2 border border-slate-200 hover:border-blue-500 hover:bg-blue-50 rounded-lg text-center cursor-pointer transition-all flex flex-col items-center gap-1 group"
                >
                  <div className="w-6 h-6 bg-slate-300 rounded-full border border-slate-400 group-hover:bg-blue-400 group-hover:border-blue-500" />
                  <span className="text-[10px] font-medium text-slate-700">วงกลม</span>
                </button>

                <button
                  type="button"
                  onClick={() => onAddCustomElement('shape', 'line')}
                  className="p-2 border border-slate-200 hover:border-blue-500 hover:bg-blue-50 rounded-lg text-center cursor-pointer transition-all flex flex-col items-center gap-1 group"
                >
                  <div className="w-8 h-1 bg-slate-400 my-2.5 rounded group-hover:bg-blue-500" />
                  <span className="text-[10px] font-medium text-slate-700">เส้นคั่น</span>
                </button>
              </div>
            </div>

            <div className="bg-slate-50 text-slate-700 leading-snug p-3.5 rounded-xl text-[10px] space-y-1.5 border border-slate-200">
              <div className="font-bold flex items-center gap-1 text-blue-600">
                <Sliders className="w-3.5 h-3.5" /> ถ้อยแถลงการใช้งาน
              </div>
              <p>
                องค์ประกอบที่เพิ่มใหม่ทั้งหมด สามารถคลิกเลือกบนตัวบัตรพนักงานทางขวา เพื่อดึงแถบคำสั่งสี ขนาดขอบ ฟอนต์ และการจัดเลเยอร์หน้าสุด-หลังสุดมาควบคุมได้ทันที
              </p>
            </div>
          </div>
        )}

        {/* TAB 5: EXCEL BATCH GENERATION */}
        {activeTab === 'batch' && (
          <div className="space-y-4 transition-all duration-300" id="panel-excel-batch">
            <div className="bg-emerald-50 text-emerald-800 p-3.5 rounded-xl border border-emerald-100 space-y-1.5">
              <h4 className="text-sm font-bold flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> การประมวลพิมพ์บัตรแบบรายกลุ่ม
              </h4>
              <p className="text-[11px] leading-relaxed opacity-95">
                ประหยัดเวลาอย่างมหาศาลโดยอัปโหลดไฟล์ตารางพนักงานเพื่อดึงข้อมูลทั้งหมดเข้าสู่กล่องแบบร่างสร้างบัตรพร้อมกัน
              </p>
            </div>

            {/* Template specs download link block */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <h5 className="text-[11px] font-bold text-slate-700 uppercase">ฟอร์แมตหัวคอลัมน์ Excel ที่รองรับ:</h5>
              <div className="font-mono text-[9px] bg-white p-2 rounded border space-y-1 text-slate-600">
                <div>A: EmployeeID (รหัสพนักงาน/รหัสบาร์โค้ด)</div>
                <div>B: Name (ชื่อ-นามสกุลพนักงาน)</div>
                <div>C: Position (ตำแหน่งพนักงาน)</div>
                <div>D: Department (แผนก/สังกัดงาน)</div>
                <div>E: PhotoURL (ลิ้งค์รูปถ่ายพนักงาน - ไม่บังคับ)</div>
              </div>
            </div>

            {/* File Upload action */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">เลือกอัปโหลดสมุดงานเอ็กเซล (.xlsx)</label>
              <div 
                onClick={() => excelInputRef.current?.click()}
                className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/30 hover:bg-emerald-50/75 rounded-xl p-4 text-center cursor-pointer transition-all flex flex-col items-center gap-1.5"
              >
                <FileSpreadsheet className="w-6 h-6 text-emerald-500" />
                <span className="text-xs font-bold text-slate-700">คลิกเพื่อเลือกไฟล์สมุดตาราง</span>
                <span className="text-[10px] text-slate-500">ลากคอลัมน์ชื่อพนักงานและรหัสบัตร</span>
                <input
                  type="file"
                  ref={excelInputRef}
                  onChange={handleExcelUpload}
                  accept=".xlsx, .xls"
                  className="hidden"
                />
              </div>
            </div>

            {/* Preview parsed batch list */}
            {batchRecords.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-slate-150">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    อัปโหลดรายชื่อแล้ว ({batchRecords.length} คน)
                  </span>
                  <button
                    onClick={() => {
                      onUploadBatch([]);
                      // Clear excel input value
                      if (excelInputRef.current) excelInputRef.current.value = '';
                    }}
                    className="text-[10px] text-red-600 font-bold hover:underline cursor-pointer"
                  >
                    ล้างรายการทั้งหมด
                  </button>
                </div>

                {/* List container */}
                <div className="max-h-60 overflow-y-auto border rounded-xl divide-y bg-slate-50 max-w-full">
                  {batchRecords.map((rc, idx) => {
                    const isActive = activeBatchIndex === idx;
                    return (
                      <div
                        key={rc.id + '-' + idx}
                        onClick={() => onSelectBatchRecord(rc)}
                        className={`p-2.5 text-xs flex items-center justify-between cursor-pointer transition-all ${
                          isActive 
                            ? 'bg-emerald-50 text-emerald-900 font-bold border-l-4 border-emerald-600 pl-1.5' 
                            : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-[9px] bg-slate-200 text-slate-600 rounded-full w-4 h-4 flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="truncate">
                            <p className="truncate font-semibold">{rc.name}</p>
                            <p className="text-[9px] text-slate-500 truncate">{rc.position} | {rc.employeeCode}</p>
                          </div>
                        </div>
                        <span className="text-[9px] text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded font-bold shrink-0">
                          พร้อมพิมพ์
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
