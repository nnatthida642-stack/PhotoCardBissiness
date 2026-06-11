/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { EmployeeData } from '../types';

// Initialize Firebase App and Auth
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request Google Sheets scope
provider.addScope('https://www.googleapis.com/auth/spreadsheets');

// Flags and cache
let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Must be called from a button click or user interaction
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Google Auth. Please check permission scopes.');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Google Sign-in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

/**
 * Extracts the spreadsheet ID from any valid Google Sheets link or returns the string if it's already an ID.
 */
export function extractSpreadsheetId(inputUrl: string): string {
  const cleaned = inputUrl.trim();
  const match = cleaned.match(/\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : cleaned;
}

/**
 * Fetch employee records from standard Sheet1 A1:Z100
 */
export async function fetchSpreadsheetRecords(spreadsheetId: string, accessToken: string): Promise<EmployeeData[]> {
  const spreadsheetIdCleaned = extractSpreadsheetId(spreadsheetId);
  // We'll fetch Sheet1 or fallback to the first sheet if name differs.
  // In Google Sheets API, we fetch the spread sheet metadata first, then the values of the first sheet.
  let range = 'Sheet1!A1:Z500';
  
  try {
    // Try Sheet1
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetIdCleaned}/values/${encodeURIComponent(range)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!response.ok) {
      // If we got an error, maybe the sheet name is different. Let's ask for spreadsheet metadata to get the first sheet name.
      const metaResponse = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetIdCleaned}?includeGridData=false`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!metaResponse.ok) {
        throw new Error(`Failed to load Google Sheet. Response status: ${metaResponse.status}`);
      }
      const meta = await metaResponse.json();
      const firstSheetName = meta.sheets?.[0]?.properties?.title || 'Sheet1';
      range = `${firstSheetName}!A1:Z500`;

      // Fetch the actual grid values
      const fallbackResponse = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetIdCleaned}/values/${encodeURIComponent(range)}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (!fallbackResponse.ok) {
        throw new Error(`Failed to load sheet values. Response status: ${fallbackResponse.status}`);
      }

      return parseSheetRows(await fallbackResponse.json());
    }

    return parseSheetRows(await response.json());
  } catch (error: any) {
    console.error('Error fetching Google Sheet records:', error);
    throw error;
  }
}

/**
 * Parses sheet rows into EmployeeData array based on header row mappings.
 */
function parseSheetRows(data: any): EmployeeData[] {
  const rows = data.values as string[][] | undefined;
  if (!rows || rows.length === 0) {
    return [];
  }

  const headers = rows[0].map(h => String(h).trim().toLowerCase());
  const records: EmployeeData[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    // Build row record
    const rowObj: any = {};
    headers.forEach((header, index) => {
      rowObj[header] = row[index] !== undefined ? String(row[index]).trim() : '';
    });

    // Align headers mapping
    const id = rowObj.employeeid || rowObj.id || rowObj['รหัสพนักงาน'] || `EMP-${1000 + i}`;
    const name = rowObj.name || rowObj.fullname || rowObj['ชื่อ'] || rowObj['ชื่อ-นามสกุล'] || `พนักงาน ${i}`;
    const position = rowObj.position || rowObj.role || rowObj['ตำแหน่ง'] || 'พนักงานองค์กร';
    const department = rowObj.department || rowObj['แผนก'] || rowObj['สังกัด'] || 'ฝ่ายปฏิบัติการ';
    const phone = rowObj.phone || rowObj.telephone || rowObj['เบอร์โทร'] || '';
    const email = rowObj.email || rowObj['อีเมล'] || '';
    const startDate = rowObj.startdate || rowObj.date || rowObj['วันที่เริ่มงาน'] || '';
    const photo = rowObj.photourl || rowObj.photo || rowObj['รูปภาพ'] || '';

    // Filter empties
    if (name || id) {
      records.push({
        id,
        employeeCode: id,
        name,
        position,
        department,
        phone,
        email,
        startDate,
        photo: photo || undefined
      });
    }
  }

  return records;
}

/**
 * Saves/overwrites employee records back to a Google Sheet
 */
export async function saveSpreadsheetRecords(spreadsheetId: string, records: EmployeeData[], accessToken: string): Promise<void> {
  const spreadsheetIdCleaned = extractSpreadsheetId(spreadsheetId);

  // 1. First get first sheet title name
  let sheetName = 'Sheet1';
  try {
    const metaResponse = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetIdCleaned}?includeGridData=false`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (metaResponse.ok) {
      const meta = await metaResponse.json();
      sheetName = meta.sheets?.[0]?.properties?.title || 'Sheet1';
    }
  } catch (e) {
    console.warn('Could not query sheet title, defaulting to Sheet1');
  }

  // 2. Format grid data
  const headers = ['EmployeeID', 'Name', 'Position', 'Department', 'Phone', 'Email', 'StartDate', 'PhotoURL'];
  const values = [
    headers,
    ...records.map(rec => [
      rec.id || rec.employeeCode || '',
      rec.name || '',
      rec.position || '',
      rec.department || '',
      rec.phone || '',
      rec.email || '',
      rec.startDate || '',
      rec.photo && rec.photo.startsWith('data:') ? '' : (rec.photo || '') // skip bulk base64 to prevent payload bloat
    ])
  ];

  // 3. Clear Sheet range first to prevent leftover rows
  const clearRange = `${sheetName}!A1:Z500`;
  try {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetIdCleaned}/values/${encodeURIComponent(clearRange)}:clear`,
      {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
      }
    );
  } catch (err) {
    console.error('Could not clear sheet values:', err);
  }

  // 4. Update values starting from A1
  const updateRange = `${sheetName}!A1`;
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetIdCleaned}/values/${encodeURIComponent(updateRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        range: updateRange,
        majorDimension: 'ROWS',
        values: values
      })
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Failed to write values to Google Sheet: ${response.status} - ${errText}`);
  }
}
