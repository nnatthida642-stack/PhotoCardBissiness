/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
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
  ChevronRight,
  Database,
  Chrome,
  ExternalLink,
  CheckCircle,
  AlertCircle,
  MapPin,
  FileText,
  Cpu,
  History
} from 'lucide-react';
import { PREDEFINED_TEMPLATES, CARD_SIZES } from '../utils';
import { CardTemplate, EmployeeData, CardSizePreset, LayoutOrientation, CardElement } from '../types';
import * as XLSX from 'xlsx';
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  fetchSpreadsheetRecords, 
  saveSpreadsheetRecords 
} from '../lib/googleSheets';
import { User as FirebaseUser } from 'firebase/auth';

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
  onUploadBatch: (records: EmployeeData[], action?: 'load' | 'append' | 'append_bulk' | 'delete') => void;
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

  // Google Sheets integration state management
  const [batchSubTab, setBatchSubTab] = useState<'excel' | 'sheets'>('sheets');
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string>('https://docs.google.com/spreadsheets/d/19qs2bJ6rparjjbvrTxiZ8uqFbBaI6j1c7Y2nlMIca90/edit?usp=sharing');
  const [isSheetLoading, setIsSheetLoading] = useState<boolean>(false);
  const [isSheetSaving, setIsSheetSaving] = useState<boolean>(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [sheetSuccess, setSheetSuccess] = useState<string | null>(null);

  // Expanded toggles for card terms & HR storage records
  const [showSecuritySection, setShowSecuritySection] = useState<boolean>(false);
  const [showEmployeeDbSection, setShowEmployeeDbSection] = useState<boolean>(false);

  // Authenticate & listen to Google Auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        setSheetError(null);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const handleGoogleLogin = async () => {
    setSheetError(null);
    setSheetSuccess(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setGoogleToken(result.accessToken);
        setSheetSuccess('ลงชื่อเข้าใช้งานด้วยบัญชี Google สำเร็จแล้ว!');
      }
    } catch (err: any) {
      setSheetError(err?.message || 'การเข้าสู่ระบบล้มเหลวกรุณาลองใหม่อีกครั้ง');
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await logout();
      setGoogleUser(null);
      setGoogleToken(null);
      setSheetSuccess('ลงชื่อออกจากระบบเรียบร้อยแล้ว');
    } catch (err: any) {
      setSheetError('เกิดข้อผิดพลาดในการลงชื่อออก');
    }
  };

  const handleLoadFromGoogleSheet = async () => {
    if (!googleToken) {
      setSheetError('กรุณาลงชื่อเข้าใช้ Google ก่อนเพื่อดึงข้อมูล');
      return;
    }
    setSheetError(null);
    setSheetSuccess(null);
    setIsSheetLoading(true);
    try {
      const records = await fetchSpreadsheetRecords(sheetUrl, googleToken);
      if (records.length === 0) {
        setSheetError('ไม่พบข้อมูลพนักงานในตารางหรือช่วงที่ระบุ กรุณาตรวจสอบคอลัมน์');
      } else {
        onUploadBatch(records, 'load');
        setSheetSuccess(`ดึงข้อมูลพนักงานจำนวน ${records.length} คนเรียบร้อยแล้ว!`);
      }
    } catch (err: any) {
      console.error(err);
      setSheetError(err?.message || 'ไม่สามารถดึงข้อมูลจาก Google Sheets ได้ กรุณาตรวจสอบสิทธิ์การแชร์ลิงก์หรือรหัสชีต');
    } finally {
      setIsSheetLoading(false);
    }
  };

  const handleSaveToGoogleSheet = async () => {
    if (!googleToken) {
      setSheetError('กรุณาลงชื่อเข้าใช้ Google ก่อนบันทึกข้อมูล');
      return;
    }
    if (batchRecords.length === 0) {
      setSheetError('ไม่มีข้อมูลพนักงานเพื่อจัดเก็บ กรุณากรอกหรืออัพโหลดตารางก่อน');
      return;
    }

    // MANDATORY USER CONFIRMATION DIALOG BEFORE DESTRUCTIVE/MUTATING WORKSPACE OPERATION
    const confirmed = window.confirm(
      `คุณต้องการบันทึกและเขียนทับข้อมูลพนักงานจำนวน ${batchRecords.length} คนกลับไปยัง Google Sheets ของคุณใช่หรือไม่?\n\nคำเตือน: การดำเนินการนี้อาจเขียนทับแถวข้อมูลเดิมที่มีอยู่ในแผ่นงานต้นทาง!`
    );
    if (!confirmed) return;

    setSheetError(null);
    setSheetSuccess(null);
    setIsSheetSaving(true);
    try {
      await saveSpreadsheetRecords(sheetUrl, batchRecords, googleToken);
      setSheetSuccess('จัดเก็บและซิงโครไนซ์ข้อมูลไปยัง Google Sheets สำเร็จแล้ว!');
    } catch (err: any) {
      console.error(err);
      setSheetError(err?.message || 'ไม่สามารถบันทึกข้อมูลลง Google Sheets ได้ กรุณาตรวจสอบสิทธิ์การแก้ไขชีต');
    } finally {
      setIsSheetSaving(false);
    }
  };
  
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
          onUploadBatch(mapped, 'load');
        }
      } catch (err) {
        alert('เกิดข้อผิดพลาดในการอ่านไฟล์ระบบเอ็กเซล กรุณาตรวจสอบหัวคอลัมน์คริตคอล');
      }
    };
    reader.readAsBinaryString(file);
  };

  // Helper to add current edited employee to batch print queue
  const handleAddActiveToBatch = () => {
    // Generate a unique ID if it conflicts, or just use the current employeeCode
    const newRecord: EmployeeData = { 
      ...employeeData, 
      id: `EMP-${Date.now()}-${Math.floor(Math.random() * 1000)}` 
    };
    onUploadBatch([...batchRecords, newRecord], 'append');
    setSheetSuccess('เพิ่มพนักงานคนนี้ลงในกลุ่มจัดพิมพ์เรียบร้อยแล้ว!');
  };

  // Helper to generate 10 mock employees for instant testing of multi-page layout
  const handleGenerateTenTestPeople = () => {
    const firstNames = ['กิตติศักดิ์', 'พงศกร', 'ชาลี', 'รัชพล', 'ธนพล', 'ปิยบุตร', 'อภิสิทธิ์', 'วรวุฒิ', 'สุรชัย', 'ทวีโชค', 'สมหญิง', 'สมจิตต์', 'พิมพ์พิศา', 'ศศิธร', 'ณัฐกานต์', 'วรรณวิสา', 'พัชรินทร์', 'ดาริกา', 'เบญจวรรณ', 'ชลดา'];
    const lastNames = ['แก้วมณี', 'ศรีทอง', 'วงศ์สุวรรณ', 'สิริอนันต์', 'รุ่งเรืองชัย', 'วัฒนพาณิชย์', 'ปัญญาดี', 'โชคเจริญ', 'เจริญวัฒนา', 'มิตรรักษ์', 'สุขใจ', 'ทองใบ', 'บุญยืน', 'รักษาธรรม', 'เกษมสุข'];
    const positions = ['Software Engineer', 'Senior Designer', 'Project Manager', 'Data Analyst', 'Marketing lead', 'Executive Director', 'HR Coordinator', 'IT Systems Officer'];
    const departments = ['ฝ่ายวิจัยและระบบงานคอมพิวเตอร์', 'ฝ่ายสนับสนุนลูกค้าสัมพันธ์', 'ฝ่ายบัญชีและกฎหมายระหว่างประเทศ', 'ฝ่ายพัฒนาองค์กรและแบรนด์ดิ้ง'];

    const newRecords = Array.from({ length: 10 }).map((_, i) => {
      const codeSuffix = Math.floor(Math.random() * 90000) + 10000;
      const rndName = `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
      const rndPos = positions[Math.floor(Math.random() * positions.length)];
      const rndDept = departments[Math.floor(Math.random() * departments.length)];
      const empId = `EMP-${codeSuffix}`;

      return {
        id: empId,
        employeeCode: `TH-${codeSuffix}`,
        name: rndName,
        position: rndPos,
        department: rndDept,
        phone: `08${Math.floor(Math.random()*10)}-${Math.floor(Math.random()*900)+100}-${Math.floor(Math.random()*9000)+1000}`,
        email: `${rndName.split(' ')[0].toLowerCase()}@corp-technology.com`,
        photo: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=256&auto=format&fit=crop',
        startDate: '100_0_0_0',
        companyAddress: employeeData.companyAddress,
        cardConditions: employeeData.cardConditions,
        companyContact: employeeData.companyContact,
        rfidCode: `RFID001-${codeSuffix}-A`,
        workHistory: 'ประวัติข้อมูลทดสอบระบบจัดกลุ่มพิมพ์ อ้างอิงปีงบประมาณ 2026',
        contractType: 'Full-Time (พนักงานประจำ)',
        idVerified: Math.random() > 0.3
      };
    });

    onUploadBatch([...batchRecords, ...newRecords], 'append_bulk');
    setSheetSuccess('สร้างรายชื่อพนักงานทดสอบ 10 คน และเพิ่มเข้าไปในคิวพิมพ์สำเร็จ!');
  };

  // Helper to delete an individual item from batch records
  const handleDeleteBatchItem = (indexToDelete: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = batchRecords.filter((_, idx) => idx !== indexToDelete);
    onUploadBatch(updated, 'delete');
    setSheetSuccess('ลบพนักงานออกจากคิวพิมพ์กลุ่มเรียบร้อยแล้ว');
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

              {/* SECTION A: CARD CONTACT & RFID SECURITY SETTINGS */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowSecuritySection(!showSecuritySection)}
                  className="w-full flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-800">ข้อมูลความปลอดภัยและแถบชิป RFID</span>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${showSecuritySection ? 'rotate-90' : ''}`} />
                </button>

                {showSecuritySection && (
                  <div className="p-3.5 space-y-3.5 border-t border-slate-100 bg-slate-50/20">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-650 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-500" /> ที่อยู่บริษัท (สำหรับส่งจัดคืนหากหาย)
                      </label>
                      <textarea
                        rows={2}
                        value={employeeData.companyAddress || ''}
                        onChange={(e) => onUpdateEmployee({ companyAddress: e.target.value })}
                        placeholder="วางที่อยู่สำหรับการจัดส่งทางไปรษณีย์คืน..."
                        className="w-full text-[11px] py-1.5 px-2.5 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none resize-none leading-normal"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-650 flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-blue-500" /> ข้อบังคับและระเบียบควบคุมตัวบัตร
                      </label>
                      <textarea
                        rows={2}
                        value={employeeData.cardConditions || ''}
                        onChange={(e) => onUpdateEmployee({ cardConditions: e.target.value })}
                        placeholder="เงื่อนไขการถือบัตรพนักงาน..."
                        className="w-full text-[11px] py-1.5 px-2.5 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none resize-none leading-normal"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-655 block">เบอร์/อีเมลฉุกเฉิน</label>
                        <input
                          type="text"
                          value={employeeData.companyContact || ''}
                          onChange={(e) => onUpdateEmployee({ companyContact: e.target.value })}
                          placeholder="เช่น โทร 02-123-4567"
                          className="w-full text-[11px] py-1.5 px-2 bg-white rounded-lg border border-slate-250 focus:border-blue-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-655 flex justify-between">
                          <span>เลข RFID / ชิป NFC</span>
                          <button
                            type="button"
                            onClick={() => {
                              const randHex = 'RFID' + Math.floor(Math.random() * 1000) + '-' + Math.random().toString(16).substr(2, 6).toUpperCase();
                              onUpdateEmployee({ rfidCode: randHex });
                            }}
                            className="text-[9px] hover:underline text-blue-600 font-bold cursor-pointer"
                          >
                            สร้างสุ่ม
                          </button>
                        </label>
                        <input
                          type="text"
                          value={employeeData.rfidCode || ''}
                          onChange={(e) => onUpdateEmployee({ rfidCode: e.target.value })}
                          placeholder="RFID001..."
                          className="w-full text-[11px] py-1.5 px-2 bg-white rounded-lg border border-slate-250 focus:border-blue-500 outline-none font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION B: SYSTEM ARCHIVE (CONTRACTS, VERIFICATION, ID COPY STATUS) */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowEmployeeDbSection(!showEmployeeDbSection)}
                  className="w-full flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-slate-800">ระบบประวัติพนักงานและแฟ้มสัญญา</span>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${showEmployeeDbSection ? 'rotate-90' : ''}`} />
                </button>

                {showEmployeeDbSection && (
                  <div className="p-3.5 space-y-3.5 border-t border-slate-100 bg-slate-50/20">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-650 flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-emerald-500" /> สัญญาจ้างและสถานะนิติกรรม
                      </label>
                      <select
                        value={employeeData.contractType || 'Full-Time (พนักงานประจำ)'}
                        onChange={(e) => onUpdateEmployee({ contractType: e.target.value })}
                        className="w-full text-[11px] py-1.5 px-2.5 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none cursor-pointer"
                      >
                        <option value="Full-Time (พนักงานประจำ)">ประจำ - สัญญาจ้างไม่จำกัดเวลา (Full-Time)</option>
                        <option value="Part-Time (สัญญาจ้างชั่วคราว)">พาร์ทไทม์ - อัตราจ้างรายวัน (Part-Time)</option>
                        <option value="Contractor (สัญญาโครงการ)">สัญญารับจ้างเหมา / โครงการ (Contractor)</option>
                        <option value="Internship (นักศึกษาฝึกงาน)">นักศึกษาโครงการเรียนรู้ฝึกงาน (Internship)</option>
                        <option value="Outsource (พนักงานสมทบภายนอก)">พนักงานสรรหาภายนอก (Outsource Partner)</option>
                      </select>
                    </div>

                    <div className="p-2.5 bg-slate-100 border border-slate-200 rounded-lg space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-medium text-slate-500">สถานะเอกสารในฐานข้อมูล:</span>
                        {employeeData.idVerified ? (
                          <span className="text-[9px] bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 animate-pulse">
                            <CheckCircle className="w-2.5 h-2.5" /> แนบสำเนาบัตรประชาชนแล้ว
                          </span>
                        ) : (
                          <span className="text-[9px] bg-amber-100 text-amber-800 border border-amber-200 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            <AlertCircle className="w-2.5 h-2.5" /> ขาดสำเนาบัตร ปชช. / รอเอกสาร
                          </span>
                        )}
                      </div>

                      <label className="flex items-center gap-2 cursor-pointer pt-0.5">
                        <input
                          type="checkbox"
                          checked={!!employeeData.idVerified}
                          onChange={(e) => onUpdateEmployee({ idVerified: e.checked ?? e.target.checked })}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span className="text-[10px] font-semibold text-slate-700">ตรวจสอบและอัปโหลดสำเนาบัตรประชาชนเข้าระบบแล้ว</span>
                      </label>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-650 flex items-center gap-1">
                        <History className="w-3.5 h-3.5 text-emerald-500" /> ประวัติการทำงานและบันทึกเพิ่มเติม
                      </label>
                      <textarea
                        rows={2}
                        value={employeeData.workHistory || ''}
                        onChange={(e) => onUpdateEmployee({ workHistory: e.target.value })}
                        placeholder="บันทึกย่อประวัติการจ้างงาน ผลงานเด่น..."
                        className="w-full text-[11px] py-1.5 px-2.5 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none resize-none leading-normal"
                      />
                    </div>
                  </div>
                )}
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

        {/* TAB 5: EXCEL/GOOGLE SHEETS BATCH GENERATION */}
        {activeTab === 'batch' && (
          <div className="space-y-4 transition-all duration-300" id="panel-excel-batch">
            {/* Segmented control tab switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl" id="batch-sub-tabs">
              <button
                type="button"
                onClick={() => setBatchSubTab('sheets')}
                className={`py-2 px-3 text-[11px] font-bold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                  batchSubTab === 'sheets'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-600 hover:text-slate-900 bg-transparent'
                }`}
              >
                <Chrome className="w-3.5 h-3.5" />
                <span>Google Sheets ออนไลน์</span>
              </button>
              <button
                type="button"
                onClick={() => setBatchSubTab('excel')}
                className={`py-2 px-3 text-[11px] font-bold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                  batchSubTab === 'excel'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-600 hover:text-slate-900 bg-transparent'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>อัปโหลด Excel ดั้งเดิม</span>
              </button>
            </div>

            {/* ERROR AND SUCCESS ALERTS */}
            {sheetError && (
              <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 rounded-xl flex items-start gap-2 text-[11px]">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span className="leading-snug">{sheetError}</span>
              </div>
            )}
            {sheetSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl flex items-start gap-2 text-[11px]">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span className="leading-snug">{sheetSuccess}</span>
              </div>
            )}

            {/* SUB-TAB 1: GOOGLE SHEETS */}
            {batchSubTab === 'sheets' && (
              <div className="space-y-4 transition-all duration-200" id="sheets-panel-sub">
                <div className="bg-blue-50 text-blue-800 p-3.5 rounded-xl border border-blue-100 space-y-1.5">
                  <h4 className="text-sm font-bold flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-blue-600" /> เชื่อมข้อมูล Google Sheets สำเร็จ
                  </h4>
                  <p className="text-[11px] leading-relaxed opacity-95">
                    เซฟและโหลดข้อมูลแบบเรียลไทม์ผ่าน Google Spreadsheet ได้โดยตรง พร้อมระบบประมวลผลคอลัมน์ให้อัตโนมัติ
                  </p>
                </div>

                {/* AUTH STATUS CONTAINER */}
                {!googleUser ? (
                  <div className="p-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 flex flex-col items-center text-center gap-3">
                    <Chrome className="w-8 h-8 text-blue-500" />
                    <div>
                      <h5 className="text-xs font-bold text-slate-800">เชื่อมต่อบัญชี Google ของคุณ</h5>
                      <p className="text-[10px] text-slate-500 max-w-xs mt-1">
                        คลิกเพื่อลงชื่อเข้าใช้ด้วยบัญชี Google เพื่ออนุญาตระบบจัดการเชื่อมโยงข้อมูลใน Google Sheets
                      </p>
                    </div>

                    {/* Official standard Google Sign-In button */}
                    <button 
                      onClick={handleGoogleLogin} 
                      type="button"
                      className="gsi-material-button w-full shadow-sm hover:shadow"
                    >
                      <div className="gsi-material-button-state"></div>
                      <div className="gsi-material-button-content-wrapper">
                        <div className="gsi-material-button-icon">
                          <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                            <path fill="none" d="M0 0h48v48H0z"></path>
                          </svg>
                        </div>
                        <span className="gsi-material-button-contents font-bold text-xs">Sign in with Google</span>
                        <span style={{ display: 'none' }}>Sign in with Google</span>
                      </div>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-blue-50/50 border border-blue-150 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center font-bold text-white text-[10px]">
                          {googleUser.displayName ? googleUser.displayName[0] : 'G'}
                        </div>
                        <div className="max-w-[140px] truncate">
                          <p className="font-bold text-slate-800 truncate leading-none">{googleUser.displayName || 'ผู้ใช้งาน Google'}</p>
                          <p className="text-[9px] text-slate-500 truncate mt-0.5">{googleUser.email}</p>
                        </div>
                      </div>
                      <button
                        onClick={handleGoogleLogout}
                        className="text-[10px] py-1 px-2.5 border border-red-200 text-red-600 font-bold max-h-7 rounded hover:bg-red-50 transition-colors cursor-pointer"
                        type="button"
                      >
                        ลงชื่อออก
                      </button>
                    </div>
                  </div>
                )}

                {/* TARGET SHEET CONFIGURATION AND ACTIONS */}
                <div className="space-y-3 pt-1">
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-slate-700">ที่อยู่อิเล็กทรอนิกส์ Google Sheet URL / ID</label>
                      <a 
                        href={sheetUrl} 
                        target="_blank" 
                        rel="noreferrer noopener"
                        className="text-[10px] text-blue-600 hover:underline flex items-center gap-1"
                      >
                        <span>เปิดใบตาราง</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <input
                      type="text"
                      value={sheetUrl}
                      onChange={(e) => setSheetUrl(e.target.value)}
                      placeholder="วางลิงก์ Google Sheets ของคุณที่นี่..."
                      className="w-full text-xs py-2 px-3 rounded-lg border border-slate-250 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isSheetLoading || !googleToken}
                      onClick={handleLoadFromGoogleSheet}
                      className="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow cursor-pointer disabled:cursor-not-allowed"
                    >
                      {isSheetLoading ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>กำลังโหลด...</span>
                        </>
                      ) : (
                        <>
                          <Database className="w-3.5 h-3.5" />
                          <span>โหลดจาก Sheets</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isSheetSaving || !googleToken || batchRecords.length === 0}
                      onClick={handleSaveToGoogleSheet}
                      className="py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow cursor-pointer disabled:cursor-not-allowed"
                    >
                      {isSheetSaving ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>กำลังบันทึก...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>เซฟกลับลง Sheets</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-[10px] text-slate-500">
                  <p className="font-bold text-slate-700">คู่มือลากคอลัมน์พนักงานบน Google ชีต:</p>
                  <p>- หน้าแรกของชีตควรมีโครงสร้างแถวแรกเป็น Header: <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">EmployeeID</code>, <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">Name</code>, <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">Position</code>, <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">Department</code>, <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">Phone</code>, <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">Email</code>, <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">PhotoURL</code></p>
                  <p>- บาร์โค้ดหน้าบัตรจะถูกเรนเดอร์และสแกนได้โดยใช้ขอบเขตข้อมูล <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[9px]">EmployeeID</code></p>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: EXCEL FILE UPLOAD */}
            {batchSubTab === 'excel' && (
              <div className="space-y-4 transition-all duration-200" id="excel-panel-sub">
                <div className="bg-emerald-50 text-emerald-800 p-3.5 rounded-xl border border-emerald-100 space-y-1.5">
                  <h4 className="text-sm font-bold flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> การอัปโหลดไฟล์ตารางออฟไลน์
                  </h4>
                  <p className="text-[11px] leading-relaxed opacity-95">
                    อัปโหลดไฟล์ไฟล์ตารางพนักงานเพื่อดึงข้อมูลทั้งหมดเข้าสู่กล่องแบบร่างสร้างบัตรพร้อมกันแบบรายกลุ่ม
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
              </div>
            )}

            {/* MANUAL MANAGE AND ADD BLOCK */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">จัดการคิวรายชื่อด้วยตนเอง (Manual Batch Control)</span>
              
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAddActiveToBatch}
                  className="py-2.5 px-3 bg-blue-50 hover:bg-gradient-to-r hover:from-blue-100 hover:to-blue-50 text-blue-700 border border-blue-200 font-bold text-[11px] rounded-lg cursor-pointer flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>เพิ่มพนักงานคนนี้ลงกลุ่ม</span>
                </button>
                
                <button
                  type="button"
                  onClick={handleGenerateTenTestPeople}
                  className="py-2.5 px-3 bg-emerald-50 hover:bg-gradient-to-r hover:from-emerald-100 hover:to-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] rounded-lg cursor-pointer flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                  <span>สุ่มสร้าง 10 คนทดสอบ</span>
                </button>
              </div>
              <p className="text-[9.5px] text-slate-400 leading-normal">
                💡 คุณสามารถปรับแต่งช่องข้อมูลต่างๆ นำภาพมาครอบครอปจัดจัดจัด จากนั้นกด "เพิ่มพนักงานรายนี้" เพื่อสะสมลงตะกร้าแบบหน้าหนังสือ 10 แผ่นต่อหน้าได้ตามประสงค์
              </p>
            </div>

            {/* SHARED PREVIEW LIST: SHOWS IN BOTH MODES FOR CLEAN CONTINUITY */}
            {batchRecords.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-slate-150">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    รายชื่อพนักงานที่ถูกโหลดค้างอยู่ ({batchRecords.length} คน)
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
                            ? 'bg-blue-50 text-blue-900 font-bold border-l-4 border-blue-600 pl-1.5' 
                            : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-[9px] bg-slate-200 text-slate-600 rounded-full w-4 h-4 flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="truncate">
                            <p className="truncate font-semibold">{rc.name}</p>
                            <p className="text-[9px] text-slate-500 truncate">{rc.position || 'พนักงาน'} | {rc.employeeCode}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[9px] text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded font-bold">
                            พร้อมพิมพ์
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteBatchItem(idx, e)}
                            className="p-1 text-slate-400 hover:text-red-650 hover:bg-slate-200/60 rounded cursor-pointer transition-colors"
                            title="ลบพนักงานรายนี้ออกจากคิว"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
