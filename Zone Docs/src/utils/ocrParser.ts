export type OcrDocumentType =
  | 'Driving Licence'
  | 'PAN Card'
  | 'Aadhaar Card'
  | 'Registration Certificate (RC)'
  | 'Permit'
  | 'Fitness Certificate'
  | 'Insurance'
  | 'Road Tax'
  | 'Other Document';

export interface OcrExtractedField {
  key: string;
  label: string;
  value: string;
}

export interface OcrDocumentMetadata {
  country: string;
  region?: string;
  era?: string;
  formatVariant: string;
}

export interface OcrFieldSchemaEntry {
  key: string;
  label: string;
}

export interface OcrExtractionResult {
  documentType: OcrDocumentType;
  confidence: number;
  fields: OcrExtractedField[];
  rawText: string;
  extractedAt: number;
  regionInfo?: OcrDocumentMetadata;
}

export const DOCUMENT_FIELD_SCHEMAS: Record<OcrDocumentType, readonly OcrFieldSchemaEntry[]> = {
  'Driving Licence': [
    { key: 'dlNumber', label: 'DL Number' },
    { key: 'state', label: 'State / Region' },
    { key: 'holderName', label: 'Holder Name' },
    { key: 'fatherSpouseName', label: 'Father / Spouse Name' },
    { key: 'dateOfBirth', label: 'Date of Birth' },
    { key: 'issueDate', label: 'Issue Date' },
    { key: 'validTillNt', label: 'Valid Till (NT)' },
    { key: 'validTillTr', label: 'Valid Till (TR)' },
    { key: 'vehicleClasses', label: 'Vehicle Classes' },
    { key: 'bloodGroup', label: 'Blood Group' },
    { key: 'issuingAuthority', label: 'Issuing Authority' }
  ],
  'Registration Certificate (RC)': [
    { key: 'registrationNumber', label: 'Registration Number' },
    { key: 'ownerName', label: 'Owner Name' },
    { key: 'chassisNumber', label: 'Chassis Number' },
    { key: 'engineNumber', label: 'Engine Number' },
    { key: 'fuelType', label: 'Fuel Type' },
    { key: 'vehicleClass', label: 'Vehicle Class' },
    { key: 'makerModel', label: 'Maker / Model' },
    { key: 'registrationDate', label: 'Registration Date' },
    { key: 'validUpto', label: 'Valid / Fitness Upto' },
    { key: 'registeringAuthority', label: 'Registering Authority' }
  ],
  Permit: [
    { key: 'permitNumber', label: 'Permit Number' },
    { key: 'permitType', label: 'Permit Type' },
    { key: 'holderName', label: 'Holder Name' },
    { key: 'vehicleNumber', label: 'Vehicle Number' },
    { key: 'validFrom', label: 'Valid From' },
    { key: 'validUpto', label: 'Valid Upto' },
    { key: 'routeArea', label: 'Route / Area' },
    { key: 'issuingAuthority', label: 'Issuing Authority' }
  ],
  'Aadhaar Card': [
    { key: 'aadhaarNumber', label: 'Aadhaar Number' },
    { key: 'vidNumber', label: 'Virtual ID (VID)' },
    { key: 'enrolmentNumber', label: 'Enrolment No.' },
    { key: 'name', label: 'Holder Name' },
    { key: 'careOf', label: 'Care Of' },
    { key: 'dob', label: 'Date / Year of Birth' },
    { key: 'gender', label: 'Gender' },
    { key: 'pinCode', label: 'PIN Code' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'issueDate', label: 'Issue / Download Date' }
  ],
  'PAN Card': [
    { key: 'panNumber', label: 'PAN Number' },
    { key: 'panCategory', label: 'Entity Category' },
    { key: 'holderName', label: 'Holder Name' },
    { key: 'fatherName', label: "Father's Name" },
    { key: 'dateOfBirth', label: 'Date of Birth' }
  ],
  'Fitness Certificate': [
    { key: 'referenceNumber', label: 'Certificate Number' },
    { key: 'vehicleNumber', label: 'Vehicle Number' },
    { key: 'holderName', label: 'Owner / Holder Name' },
    { key: 'vehicleClass', label: 'Vehicle Class' },
    { key: 'validFrom', label: 'Inspection / Issue Date' },
    { key: 'validUpto', label: 'Next Inspection / Valid Upto' },
    { key: 'inspectingAuthority', label: 'Inspecting Authority' },
    { key: 'fitnessStatus', label: 'Fitness Status' }
  ],
  Insurance: [
    { key: 'referenceNumber', label: 'Policy Number' },
    { key: 'insurer', label: 'Insurer' },
    { key: 'policyType', label: 'Coverage Type' },
    { key: 'holderName', label: 'Insured Name' },
    { key: 'vehicleNumber', label: 'Vehicle Number' },
    { key: 'chassisNumber', label: 'Chassis / VIN' },
    { key: 'validFrom', label: 'Policy Start Date' },
    { key: 'validUpto', label: 'Policy Expiry Date' }
  ],
  'Road Tax': [
    { key: 'referenceNumber', label: 'Receipt Number' },
    { key: 'vehicleNumber', label: 'Vehicle Number' },
    { key: 'holderName', label: 'Owner Name' },
    { key: 'taxMode', label: 'Tax Mode / Period' },
    { key: 'validFrom', label: 'Tax From' },
    { key: 'validUpto', label: 'Tax Valid Upto' },
    { key: 'issuingAuthority', label: 'Issuing Authority' }
  ],
  'Other Document': []
};

export function getStandardFieldsForDocumentType(
  documentType: OcrDocumentType
): readonly OcrFieldSchemaEntry[] {
  return DOCUMENT_FIELD_SCHEMAS[documentType] ?? [];
}

type CountryContext =
  | 'India'
  | 'United States'
  | 'United Kingdom'
  | 'United Arab Emirates'
  | 'Canada'
  | 'International';

const VALID_INDIAN_STATE_CODES = new Set<string>([
  'AN', 'AP', 'AR', 'AS', 'BR', 'CG', 'CH', 'DD', 'DL', 'DN',
  'GA', 'GJ', 'HP', 'HR', 'JH', 'JK', 'KA', 'KL', 'LA', 'LD',
  'MH', 'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'OR', 'PB', 'PY',
  'RJ', 'SK', 'TG', 'TN', 'TR', 'TS', 'UA', 'UK', 'UP', 'WB'
]);

const STATE_NAME_MAP: Record<string, string> = {
  AN: 'Andaman & Nicobar (AN)',
  AP: 'Andhra Pradesh (AP)',
  AR: 'Arunachal Pradesh (AR)',
  AS: 'Assam (AS)',
  BR: 'Bihar (BR)',
  CG: 'Chhattisgarh (CG)',
  CH: 'Chandigarh (CH)',
  DD: 'Dadra & Nagar Haveli and Daman & Diu (DD)',
  DL: 'Delhi (DL)',
  DN: 'Dadra & Nagar Haveli (DN)',
  GA: 'Goa (GA)',
  GJ: 'Gujarat (GJ)',
  HP: 'Himachal Pradesh (HP)',
  HR: 'Haryana (HR)',
  JH: 'Jharkhand (JH)',
  JK: 'Jammu & Kashmir (JK)',
  KA: 'Karnataka (KA)',
  KL: 'Kerala (KL)',
  LA: 'Ladakh (LA)',
  LD: 'Lakshadweep (LD)',
  MH: 'Maharashtra (MH)',
  ML: 'Meghalaya (ML)',
  MN: 'Manipur (MN)',
  MP: 'Madhya Pradesh (MP)',
  MZ: 'Mizoram (MZ)',
  NL: 'Nagaland (NL)',
  OD: 'Odisha (OD)',
  OR: 'Odisha (OR)',
  PB: 'Punjab (PB)',
  PY: 'Puducherry (PY)',
  RJ: 'Rajasthan (RJ)',
  SK: 'Sikkim (SK)',
  TG: 'Telangana (TG)',
  TN: 'Tamil Nadu (TN)',
  TR: 'Tripura (TR)',
  TS: 'Telangana (TS)',
  UA: 'Uttarakhand (UA)',
  UK: 'Uttarakhand (UK)',
  UP: 'Uttar Pradesh (UP)',
  WB: 'West Bengal (WB)'
};

const INDIAN_STATE_NAME_TO_LABEL: Array<[RegExp, string]> = [
  [/\bANDAMAN\b/, 'Andaman & Nicobar (AN)'],
  [/\bANDHRA\s+PRADESH\b/, 'Andhra Pradesh (AP)'],
  [/\bARUNACHAL\s+PRADESH\b/, 'Arunachal Pradesh (AR)'],
  [/\bASSAM\b/, 'Assam (AS)'],
  [/\bBIHAR\b/, 'Bihar (BR)'],
  [/\bCHHATTISGARH\b/, 'Chhattisgarh (CG)'],
  [/\bCHANDIGARH\b/, 'Chandigarh (CH)'],
  [/\bDAMAN\b|\bDADRA\b/, 'Dadra & Nagar Haveli and Daman & Diu (DD)'],
  [/\bDELHI\b|\bNCT\s+OF\s+DELHI\b/, 'Delhi (DL)'],
  [/\bGOA\b/, 'Goa (GA)'],
  [/\bGUJARAT\b/, 'Gujarat (GJ)'],
  [/\bHIMACHAL\s+PRADESH\b/, 'Himachal Pradesh (HP)'],
  [/\bHARYANA\b/, 'Haryana (HR)'],
  [/\bJHARKHAND\b/, 'Jharkhand (JH)'],
  [/\bJAMMU\b|\bKASHMIR\b/, 'Jammu & Kashmir (JK)'],
  [/\bKARNATAKA\b/, 'Karnataka (KA)'],
  [/\bKERALA\b/, 'Kerala (KL)'],
  [/\bLADAKH\b/, 'Ladakh (LA)'],
  [/\bLAKSHADWEEP\b/, 'Lakshadweep (LD)'],
  [/\bMAHARASHTRA\b/, 'Maharashtra (MH)'],
  [/\bMEGHALAYA\b/, 'Meghalaya (ML)'],
  [/\bMANIPUR\b/, 'Manipur (MN)'],
  [/\bMADHYA\s+PRADESH\b/, 'Madhya Pradesh (MP)'],
  [/\bMIZORAM\b/, 'Mizoram (MZ)'],
  [/\bNAGALAND\b/, 'Nagaland (NL)'],
  [/\bODISHA\b|\bORISSA\b/, 'Odisha (OD)'],
  [/\bPUNJAB\b/, 'Punjab (PB)'],
  [/\bPUDUCHERRY\b|\bPONDICHERRY\b/, 'Puducherry (PY)'],
  [/\bRAJASTHAN\b/, 'Rajasthan (RJ)'],
  [/\bSIKKIM\b/, 'Sikkim (SK)'],
  [/\bTELANGANA\b/, 'Telangana (TS)'],
  [/\bTAMIL\s+NADU\b/, 'Tamil Nadu (TN)'],
  [/\bTRIPURA\b/, 'Tripura (TR)'],
  [/\bUTTARAKHAND\b|\bUTTARANCHAL\b/, 'Uttarakhand (UK)'],
  [/\bUTTAR\s+PRADESH\b/, 'Uttar Pradesh (UP)'],
  [/\bWEST\s+BENGAL\b/, 'West Bengal (WB)']
];

const US_STATE_NAME_MAP: Record<string, string> = {
  AL: 'Alabama (AL)',
  AK: 'Alaska (AK)',
  AZ: 'Arizona (AZ)',
  AR: 'Arkansas (AR)',
  CA: 'California (CA)',
  CO: 'Colorado (CO)',
  CT: 'Connecticut (CT)',
  DE: 'Delaware (DE)',
  FL: 'Florida (FL)',
  GA: 'Georgia (GA)',
  HI: 'Hawaii (HI)',
  ID: 'Idaho (ID)',
  IL: 'Illinois (IL)',
  IN: 'Indiana (IN)',
  IA: 'Iowa (IA)',
  KS: 'Kansas (KS)',
  KY: 'Kentucky (KY)',
  LA: 'Louisiana (LA)',
  ME: 'Maine (ME)',
  MD: 'Maryland (MD)',
  MA: 'Massachusetts (MA)',
  MI: 'Michigan (MI)',
  MN: 'Minnesota (MN)',
  MS: 'Mississippi (MS)',
  MO: 'Missouri (MO)',
  MT: 'Montana (MT)',
  NE: 'Nebraska (NE)',
  NV: 'Nevada (NV)',
  NH: 'New Hampshire (NH)',
  NJ: 'New Jersey (NJ)',
  NM: 'New Mexico (NM)',
  NY: 'New York (NY)',
  NC: 'North Carolina (NC)',
  ND: 'North Dakota (ND)',
  OH: 'Ohio (OH)',
  OK: 'Oklahoma (OK)',
  OR: 'Oregon (OR)',
  PA: 'Pennsylvania (PA)',
  RI: 'Rhode Island (RI)',
  SC: 'South Carolina (SC)',
  SD: 'South Dakota (SD)',
  TN: 'Tennessee (TN)',
  TX: 'Texas (TX)',
  UT: 'Utah (UT)',
  VT: 'Vermont (VT)',
  VA: 'Virginia (VA)',
  WA: 'Washington (WA)',
  WV: 'West Virginia (WV)',
  WI: 'Wisconsin (WI)',
  WY: 'Wyoming (WY)',
  DC: 'District of Columbia (DC)'
};

const US_STATE_FULL_NAME_MAP: Array<[RegExp, string]> = [
  [/\bCALIFORNIA\b/, 'California (CA)'],
  [/\bTEXAS\b/, 'Texas (TX)'],
  [/\bNEW\s+YORK\b/, 'New York (NY)'],
  [/\bFLORIDA\b/, 'Florida (FL)'],
  [/\bILLINOIS\b/, 'Illinois (IL)'],
  [/\bARKANSAS\b/, 'Arkansas (AR)'],
  [/\bGEORGIA\b/, 'Georgia (GA)'],
  [/\bLOUISIANA\b/, 'Louisiana (LA)'],
  [/\bMINNESOTA\b/, 'Minnesota (MN)'],
  [/\bOREGON\b/, 'Oregon (OR)'],
  [/\bTENNESSEE\b/, 'Tennessee (TN)'],
  [/\bWASHINGTON\b/, 'Washington (WA)'],
  [/\bARIZONA\b/, 'Arizona (AZ)'],
  [/\bNEVADA\b/, 'Nevada (NV)'],
  [/\bOHIO\b/, 'Ohio (OH)'],
  [/\bMICHIGAN\b/, 'Michigan (MI)'],
  [/\bVIRGINIA\b/, 'Virginia (VA)'],
  [/\bNORTH\s+CAROLINA\b/, 'North Carolina (NC)'],
  [/\bPENNSYLVANIA\b/, 'Pennsylvania (PA)'],
  [/\bNEW\s+JERSEY\b/, 'New Jersey (NJ)'],
  [/\bMASSACHUSETTS\b/, 'Massachusetts (MA)'],
  [/\bCOLORADO\b/, 'Colorado (CO)'],
  [/\bALABAMA\b/, 'Alabama (AL)'],
  [/\bINDIANA\b/, 'Indiana (IN)'],
  [/\bMARYLAND\b/, 'Maryland (MD)'],
  [/\bWISCONSIN\b/, 'Wisconsin (WI)'],
  [/\bMISSOURI\b/, 'Missouri (MO)'],
  [/\bUTAH\b/, 'Utah (UT)']
];

const UAE_EMIRATES: Array<[RegExp, string]> = [
  [/\bDUBAI\b/, 'Dubai'],
  [/\bABU\s+DHABI\b/, 'Abu Dhabi'],
  [/\bSHARJAH\b/, 'Sharjah'],
  [/\bAJMAN\b/, 'Ajman'],
  [/\bRAS\s+AL\s+KHAIMAH\b/, 'Ras Al Khaimah'],
  [/\bFUJAIRAH\b/, 'Fujairah'],
  [/\bUMM\s+AL\s+QUWAIN\b/, 'Umm Al Quwain']
];

const PAN_ENTITY_CATEGORY_MAP: Record<string, string> = {
  P: 'Individual',
  C: 'Company',
  H: 'HUF',
  F: 'Firm',
  A: 'AOP',
  T: 'Trust',
  B: 'BOI',
  L: 'Local Authority',
  J: 'Artificial Juridical Person',
  G: 'Government'
};

const PAN_ENTITY_CODES = new Set(Object.keys(PAN_ENTITY_CATEGORY_MAP));

const MONTH_NAME_MAP: Record<string, number> = {
  JAN: 1,
  JANUARY: 1,
  FEB: 2,
  FEBRUARY: 2,
  MAR: 3,
  MARCH: 3,
  APR: 4,
  APRIL: 4,
  MAY: 5,
  JUN: 6,
  JUNE: 6,
  JUL: 7,
  JULY: 7,
  AUG: 8,
  AUGUST: 8,
  SEP: 9,
  SEPT: 9,
  SEPTEMBER: 9,
  OCT: 10,
  OCTOBER: 10,
  NOV: 11,
  NOVEMBER: 11,
  DEC: 12,
  DECEMBER: 12
};

const MONTH_NAME_RE =
  '(?:JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUNE?|JULY?|AUG(?:UST)?|SEPT?(?:EMBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?)';

export const DATE_PATTERN = `(?:\\d{1,2}[\\/.\\-]\\d{1,2}[\\/.\\-](?:19|20)\\d{2}|(?:19|20)\\d{2}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{1,2}|\\d{1,2}[\\s\\-]+${MONTH_NAME_RE}[\\s,\\-]+(?:19|20)\\d{2}|${MONTH_NAME_RE}\\s+\\d{1,2},?\\s+(?:19|20)\\d{2})`;

const SHORT_YEAR_DATE_PATTERN = `\\b(\\d{1,2}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{2})\\b(?![\\/.\\-]\\d)`;

const LEGACY_3LETTER_PLATE_PREFIXES = new Set([
  'MYA', 'MYB', 'MYC', 'MYD', 'MYE', 'MYG', 'MYH', 'MYK', 'MYM', 'MYN', 'MYP', 'MYR', 'MYS', 'MYT', 'MYU', 'MYW', 'MYX', 'MYY', 'MYZ',
  'BMA', 'BMB', 'BMC', 'BMD', 'BMF', 'BMG', 'BMH', 'BMJ', 'BMK', 'BML', 'BMM', 'BMO', 'BMP', 'BMR', 'BMS', 'BMT', 'BMU', 'BMW', 'BMX', 'BMY', 'BMZ',
  'BYH', 'BYJ', 'BYK', 'BYL', 'BYM', 'BYN', 'BYO', 'BYP', 'BYR', 'BYS', 'BYT', 'BYU', 'BYW', 'BYX', 'BYY', 'BYZ',
  'DLI', 'DLA', 'DLB', 'DLC', 'DLD', 'DLE', 'DLF', 'DLG', 'DLH', 'DLJ', 'DLK', 'DLP', 'DLR', 'DLS', 'DLT', 'DLU', 'DLV', 'DLW', 'DLX', 'DLY', 'DLZ',
  'TMN', 'TMA', 'TMB', 'TMC', 'TMD', 'TME', 'TMF', 'TMG', 'TMH', 'TMJ', 'TMK', 'TML', 'TMM', 'TMO', 'TMP', 'TMR', 'TMS', 'TMT', 'TMU', 'TMW', 'TMX', 'TMY', 'TMZ',
  'KLO', 'KLA', 'KLB', 'KLC', 'KLD', 'KLE', 'KLF', 'KLG', 'KLH', 'KLJ', 'KLK', 'KLM', 'KLN', 'KLP', 'KLR', 'KLS', 'KLT', 'KLU', 'KLW', 'KLX', 'KLY', 'KLZ',
  'MHD', 'MHA', 'MHB', 'MHC', 'MHE', 'MHF', 'MHG', 'MHH', 'MHJ', 'MHK', 'MHL', 'MHM', 'MHN', 'MHO', 'MHP', 'MHR', 'MHS', 'MHT', 'MHU', 'MHW', 'MHX', 'MHY', 'MHZ',
  'APX', 'APA', 'APB', 'APC', 'APD', 'APE', 'APF', 'APG', 'APH', 'APJ', 'APK', 'APL', 'APM', 'APN', 'APO', 'APP', 'APR', 'APS', 'APT', 'APU', 'APW', 'APY', 'APZ',
  'WBA', 'WBB', 'WBC', 'WBD', 'WBE', 'WBF', 'WBG', 'WBH', 'WBJ', 'WBK', 'WBL', 'WBM', 'WBN', 'WBO', 'WBP', 'WBR', 'WBS', 'WBT', 'WBU', 'WBW', 'WBX', 'WBY', 'WBZ',
  'UPZ', 'GJA', 'RJA', 'PBA', 'MPA', 'HYA', 'ORA', 'BRA', 'ASA', 'CHA', 'GOA'
]);

const NON_PLATE_3LETTER_WORDS = new Set([
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
  'PIN', 'STD', 'EXT', 'REF', 'POL', 'TAX', 'RTO', 'VIN', 'MOT', 'ATS', 'VID', 'UID',
  'COV', 'LMV', 'HMV', 'MGV', 'HGV', 'PSV', 'CNG', 'LPG', 'BOV', 'DOB', 'DOI', 'EXP',
  'ISS', 'DLN', 'V5C', 'USA', 'UAE', 'RTA', 'DMV', 'IDP', 'NOC', 'PUC', 'PAN', 'TIN',
  'EIN', 'UTR', 'REG', 'ENG', 'VEH', 'CAT', 'MOD', 'SER', 'NUM', 'BOX', 'ZIP', 'TEL',
  'FAX', 'URL', 'WWW', 'FOR', 'AND', 'THE', 'YES', 'NOT', 'NIL', 'ANY', 'ALL', 'ONE', 'TWO'
]);

function normalizeOcrText(rawText: string): { text: string; lines: string[] } {
  const cleaned = (rawText ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-');

  const lines = cleaned
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length > 0);

  return {
    text: lines.join('\n'),
    lines
  };
}

function cleanFieldValue(value: string): string {
  return value
    .replace(/^[:\-–—|\s]+/, '')
    .replace(/[:\-–—|\s]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isLikelyHeaderOrNoise(line: string): boolean {
  const upper = line.toUpperCase().trim();
  if (!upper || upper.length < 2) return true;
  if (/^[^A-Z0-9]+$/i.test(upper)) return true;
  const noiseKeywords = [
    'INCOME TAX DEPARTMENT',
    'GOVT. OF INDIA',
    'GOVT OF INDIA',
    'GOVERNMENT OF INDIA',
    'PERMANENT ACCOUNT NUMBER',
    'INDIAN UNION DRIVING',
    'DRIVING LICENCE',
    'DRIVING LICENSE',
    'CERTIFICATE OF REGISTRATION',
    'REGISTRATION CERTIFICATE',
    'CERTIFICATE OF FITNESS',
    'FITNESS CERTIFICATE',
    'CERTIFICATE OF INSURANCE',
    'SIGNATURE',
    'HOLDER SIGNATURE',
    'UNIQUE IDENTIFICATION AUTHORITY',
    'MERA AADHAAR'
  ];
  return noiseKeywords.some((kw) => upper === kw || upper.startsWith(`${kw} CARD`));
}

function isLabelOnlyFragment(val: string): boolean {
  return /^(?:name|dob|date of birth|father'?s? name|holder name|owner name|insured name|s\s*\/\s*w\s*\/\s*d|s\s*\/\s*d\s*\/\s*w|issue date|date of issue|valid from|valid till|valid upto|validity(?:\s*\((?:nt|tr)\))?|chassis no|engine no|fuel(?:\s*used)?|permit no|vehicle no|regn?\.?\s*no|route\s*\/\s*area|policy no|certificate no|receipt no|tax mode)\s*:?$/i.test(
    val.trim()
  );
}

function looksLikeStandaloneLabel(line: string): boolean {
  const trimmed = line.trim();
  return (
    /^[A-Za-z][A-Za-z0-9\s\/().'-]{1,35}:\s*$/.test(trimmed) ||
    /^(?:1|2|3|4a|4b|4c|5|9)\.\s*$/i.test(trimmed)
  );
}

function matchLabeledLine(lines: string[], labelPatterns: RegExp[]): string | null {
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const pattern of labelPatterns) {
      const m = line.match(pattern);
      if (m) {
        const inlineVal = cleanFieldValue(m[1] ?? '');
        if (inlineVal && !isLabelOnlyFragment(inlineVal)) {
          return inlineVal;
        }
        if (i + 1 < lines.length) {
          const nextRaw = lines[i + 1];
          const nextLine = cleanFieldValue(nextRaw);
          const nextIsAnotherKeyValue = /^[A-Za-z][A-Za-z0-9\s\/().'-]{1,28}\s*:\s*\S+/.test(nextRaw);
          if (
            nextLine &&
            !nextIsAnotherKeyValue &&
            !isLikelyHeaderOrNoise(nextLine) &&
            !looksLikeStandaloneLabel(nextLine)
          ) {
            return nextLine;
          }
        }
      }
    }
  }
  return null;
}

function isValidDayMonthBounds(day: number, month: number): boolean {
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function isValidDateCandidate(candidate: string, allowMmDd: boolean): boolean {
  const trimmed = candidate.trim().toUpperCase();

  // YYYY-MM-DD
  let m = trimmed.match(/^((?:19|20)\d{2})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/);
  if (m) {
    const month = Number(m[2]);
    const day = Number(m[3]);
    return isValidDayMonthBounds(day, month);
  }

  // DD/MM/YYYY or DD/MM/YY (or MM/DD/YYYY in US)
  m = trimmed.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
  if (m) {
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    if (isValidDayMonthBounds(p1, p2)) return true;
    if (allowMmDd && isValidDayMonthBounds(p2, p1)) return true;
    return false;
  }

  // DD MMM YYYY
  m = trimmed.match(/^(\d{1,2})[\s\-]+([A-Z]+)[\s,\-]+(?:19|20)\d{2}$/);
  if (m) {
    const day = Number(m[1]);
    const month = MONTH_NAME_MAP[m[2]];
    return Boolean(month && isValidDayMonthBounds(day, month));
  }

  // MMM DD, YYYY
  m = trimmed.match(/^([A-Z]+)\s+(\d{1,2}),?\s+(?:19|20)\d{2}$/);
  if (m) {
    const month = MONTH_NAME_MAP[m[1]];
    const day = Number(m[2]);
    return Boolean(month && isValidDayMonthBounds(day, month));
  }

  return false;
}

function extractDateFromString(
  input: string | null,
  options?: { allowShortYear?: boolean; allowMmDd?: boolean }
): string | null {
  if (!input) return null;
  const allowMmDd = options?.allowMmDd ?? false;
  const globalRe = new RegExp(`(${DATE_PATTERN})`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = globalRe.exec(input)) !== null) {
    const candidate = m[1].replace(/\s+/g, ' ').trim();
    if (isValidDateCandidate(candidate, allowMmDd)) {
      return candidate;
    }
  }

  if (options?.allowShortYear) {
    const shortRe = new RegExp(SHORT_YEAR_DATE_PATTERN, 'g');
    while ((m = shortRe.exec(input)) !== null) {
      const prefixChar = m.index > 0 ? input[m.index - 1] : '';
      if (prefixChar === '/' || prefixChar === '-') continue;
      const candidate = m[1].trim();
      if (isValidDateCandidate(candidate, allowMmDd)) {
        return candidate;
      }
    }
  }

  return null;
}

function extractLabeledDate(
  lines: string[],
  labelPatterns: RegExp[],
  allowMmDd = false
): string | null {
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const pattern of labelPatterns) {
      const m = line.match(pattern);
      if (m) {
        const tail = (m[1] ?? '').trim();
        const dateInTail = extractDateFromString(tail, {
          allowShortYear: true,
          allowMmDd
        });
        if (dateInTail) return dateInTail;
        if (!tail && i + 1 < lines.length) {
          const nextRaw = lines[i + 1];
          const nextIsAnotherKeyValue = /^[A-Za-z][A-Za-z0-9\s\/().'-]{1,28}\s*:\s*\S+/.test(nextRaw);
          if (!nextIsAnotherKeyValue) {
            const nextDate = extractDateFromString(nextRaw, {
              allowShortYear: true,
              allowMmDd
            });
            if (nextDate) return nextDate;
          }
        }
      }
    }
  }
  return null;
}

function isInternationalDrivingPermit(text: string): boolean {
  const upper = text.toUpperCase();
  if (/INTERNATIONAL\s+DRIVING\s+PERMIT/i.test(upper)) return true;
  if (
    /\bIDP\b/.test(upper) &&
    /(?:1949|1968|CONVENTION|DRIVING|LICEN[CS]E|CATEGORIES|VEHICLES)/.test(upper)
  ) {
    return true;
  }
  return false;
}

function detectCountryContext(text: string, hint?: string): CountryContext {
  const upper = text.toUpperCase();
  const hintUpper = (hint ?? '').toUpperCase();

  if (isInternationalDrivingPermit(upper)) {
    return 'International';
  }

  const hasIndianMarker =
    /INDIAN\s+UNION|GOVT\.?\s*OF\s*INDIA|GOVERNMENT\s+OF\s+INDIA|\bSARATHI\b|\bVAHAN\b|\bUIDAI\b|\bAADHAAR\b|\bAADHAR\b|\bNSDL\b|\bUTIITSL\b|INCOME\s*TAX\s*DEPARTMENT|PERMANENT\s*ACCOUNT\s*NUMBER|\bFORM\s*23A?\b|\bFORM\s*38A?\b|\bRTO\b|VALID(?:ITY|\s*TILL)\s*\((?:NT|TR)\)|\bMCWG\b|\bMCWOG\b|\bLMV-?TR\b|ALL\s+INDIA\s+TOURIST\s+PERMIT|NATIONAL\s+PERMIT|CONTRACT\s+CARRIAGE|GOODS\s+CARRIAGE|AUTO\s+RICKSHAW|BHARAT\s+SERIES/.test(
      upper
    ) ||
    INDIAN_STATE_NAME_TO_LABEL.some(([re]) =>
      new RegExp(`(?:GOVERNMENT|GOVT\\.?|TRANSPORT\\s+DEPARTMENT|STATE)\\s+(?:OF\\s+)?${re.source}`, 'i').test(upper)
    );

  const hasUaeMarker =
    /\bUNITED\s+ARAB\s+EMIRATES\b|\bU\.?A\.?E\.?\b|\bMULKIYA\b|\bROADS\s+AND\s+TRANSPORT\s+AUTHORITY\b|\bTRAFFIC\s+PLATE\s+NO\b|\bTRAFFIC\s+CODE\b|\bTASJEEL\b|\bADNOC\b|\bSHAMIL\b|\bDUBAI\b|\bABU\s+DHABI\b|\bSHARJAH\b/.test(
      upper
    );

  const hasUkMarker =
    /\bUNITED\s+KINGDOM\b|\bGREAT\s+BRITAIN\b|\bDVLA\b|\bDVSA\b|\bV5C\b|\bMOT\s+TEST(?:\s+CERTIFICATE)?\b|\bVEHICLE\s+EXCISE\s+DUTY\b|\bDRIVER\s+AND\s+VEHICLE\s+LICENSING\b|\bREGISTRATION\s+MARK\b|\bDATE\s+OF\s+FIRST\s+REGISTRATION\b|\bOPERATOR\s+LICENCE\b|\bGOV\.UK\b/.test(
      upper
    ) ||
    (!hasIndianMarker &&
      /\b[A-Z9]{5,6}\d{6}[A-Z9]{2}[A-Z0-9]{2,3}\b/.test(upper) &&
      /\b(?:1\.|2\.|3\.|4[ABC]\.|5\.)/.test(upper));

  const hasCanadaMarker =
    !hasIndianMarker &&
    /\bCANADA\b|\bONTARIO\b|\bSERVICEONTARIO\b|\bBRITISH\s+COLUMBIA\b|\bQUEBEC\b|\bALBERTA\b|\bICBC\b/.test(
      upper
    );

  const hasUsStateCue = US_STATE_FULL_NAME_MAP.some(([re]) =>
    new RegExp(`(?:STATE\\s+OF\\s+)?${re.source}`, 'i').test(upper)
  );
  const hasUsMarker =
    !hasIndianMarker &&
    (/\bUNITED\s+STATES\b|\bU\.?S\.?A\.?\b|\bDMV\b|\bDEPARTMENT\s+OF\s+MOTOR\s+VEHICLES\b|\bDRIVER'?S?\s+LICENSE\b|\bOPERATOR\s+LICENSE\b|\bCERTIFICATE\s+OF\s+TITLE\b|\bMOTOR\s+CARRIER\s+PERMIT\b|\bINSURANCE\s+IDENTIFICATION\s+CARD\b|\bSAFETY\s*(?:AND|&|\/)?\s*EMISSIONS\s+INSPECTION\b|\bEMISSIONS\s+INSPECTION\b|\bDLN\b/.test(
      upper
    ) ||
      (hasUsStateCue && /\b(?:ISS|EXP|LIC(?:ENSE)?\s*NO|PLATE\s*NO|VIN)\b/.test(upper)));

  if (hasUaeMarker && !hasIndianMarker) return 'United Arab Emirates';
  if (hasUkMarker && !hasIndianMarker) return 'United Kingdom';
  if (hasCanadaMarker) return 'Canada';
  if (hasUsMarker) return 'United States';

  if (hintUpper.includes('AADHAAR') || hintUpper.includes('PAN')) {
    if (!hasUsMarker && !hasUkMarker && !hasUaeMarker) return 'India';
  }

  return 'India';
}

function repairDlDigitChar(ch: string): { char: string; repaired: boolean } | null {
  if (/[0-9]/.test(ch)) return { char: ch, repaired: false };
  switch (ch) {
    case 'O':
    case 'Q':
    case 'D':
      return { char: '0', repaired: true };
    case 'I':
    case 'L':
      return { char: '1', repaired: true };
    case 'S':
      return { char: '5', repaired: true };
    case 'B':
      return { char: '8', repaired: true };
    default:
      return null;
  }
}

function tryRepairDlCandidate(rawCandidate: string): string | null {
  const upper = rawCandidate.toUpperCase().replace(/\s+/g, ' ').trim();
  if (upper.length < 11) return null;

  const stateCode = upper.slice(0, 2);
  if (!VALID_INDIAN_STATE_CODES.has(stateCode)) return null;

  const match = upper.match(
    /^([A-Z]{2})([-\s/]?)([0-9OQDISLB]{2})((?:[-\s/]?[A-Z]{1,2})?)([-\s/]?)((?:19|20|1O|2O)[0-9OQDISLB]{2})([-\s/]?)([0-9OQDISLB]{4,8})$/
  );
  if (!match) return null;

  const [, state, sep1, distRaw, seriesRaw, sep2, yearRaw, sep3, serialRaw] = match;
  let repairs = 0;

  const fixDigits = (segment: string): string | null => {
    let out = '';
    for (const ch of segment) {
      const res = repairDlDigitChar(ch);
      if (!res) return null;
      out += res.char;
      if (res.repaired) repairs += 1;
    }
    return out;
  };

  const dist = fixDigits(distRaw);
  const year = fixDigits(yearRaw);
  const serial = fixDigits(serialRaw);
  if (!dist || !year || !serial || repairs > 3) return null;

  const yearNum = Number(year);
  if (yearNum < 1950 || yearNum > 2099) return null;

  return `${state}${sep1}${dist}${seriesRaw}${sep2}${year}${sep3}${serial}`;
}

function findIndianDrivingLicenceNumber(lines: string[], text: string): string | null {
  const labeled = matchLabeledLine(lines, [
    /(?:DL\s*No\.?|D\.L\.?\s*No\.?|Driving\s*Licen[cs]e\s*No\.?|Licen[cs]e\s*No\.?)\s*[:\-]?\s*(.*)$/i
  ]);

  // Legacy P/DL/... booklet prefix when explicitly labeled
  if (labeled) {
    const pdlMatch = labeled.toUpperCase().match(/\b(P\/DL\/[A-Z0-9\/\-]{5,24})\b/);
    if (pdlMatch) {
      return pdlMatch[1];
    }
  }

  const dlPatterns = [
    /\b([A-Z]{2}[-\s/]?\d{2}(?:[-\s/]?[A-Z]{1,2})?[-\s/]?(?:19|20)\d{2}[-\s/]?\d{4,8})\b/gi,
    /\b([A-Z]{2}[-\s/]?\d{2}(?:[-\s/]?[A-Z]{1,2})?[-\s/]?\d{4}[-\s/]?\d{4,7})\b/gi,
    // Legacy 2-digit year slash/hyphen format (e.g. DL-04/98/012345, UP-32-99-12345)
    /\b([A-Z]{2}[-\s/]?\d{2}(?:[-\s/]?[A-Z]{1,2})?[-\/]\d{2}[-\/]\d{4,8})\b/gi
  ];

  const candidates: string[] = [];
  if (labeled) {
    for (const re of dlPatterns) {
      const m = labeled.toUpperCase().match(re);
      if (m && m[0]) candidates.push(m[0]);
    }
  }

  const upperText = text.toUpperCase();
  for (const re of dlPatterns) {
    let match: RegExpExecArray | null;
    while ((match = re.exec(upperText)) !== null) {
      // Avoid matching inside slash/hyphen-prefixed certificate/permit IDs (e.g. FC/KA01/2024/8899)
      const prevChar = match.index > 0 ? upperText[match.index - 1] : '';
      if (prevChar === '/' || prevChar === '-') continue;
      candidates.push(match[1]);
    }
  }

  for (const rawCandidate of candidates) {
    const clean = rawCandidate.replace(/\s+/g, ' ').trim();
    const stateCode = clean.slice(0, 2);
    if (VALID_INDIAN_STATE_CODES.has(stateCode)) {
      return clean;
    }
  }

  // Bounded OCR-confusion repair (e.g. KAO1 2O190012345 -> KA01 20190012345)
  const noisyPattern =
    /\b([A-Z]{2}[-\s/]?[0-9OQDISLB]{2}(?:[-\s/]?[A-Z]{1,2})?[-\s/]?(?:19|20|1O|2O)[0-9OQDISLB]{2}[-\s/]?[0-9OQDISLB]{4,8})\b/gi;
  if (labeled) {
    const repairedLabeled = tryRepairDlCandidate(labeled);
    if (repairedLabeled) return repairedLabeled;
  }
  let noisyMatch: RegExpExecArray | null;
  while ((noisyMatch = noisyPattern.exec(upperText)) !== null) {
    const prevChar = noisyMatch.index > 0 ? upperText[noisyMatch.index - 1] : '';
    if (prevChar === '/' || prevChar === '-') continue;
    const repaired = tryRepairDlCandidate(noisyMatch[1]);
    if (repaired) return repaired;
  }

  if (labeled) {
    const compact = labeled.toUpperCase().replace(/[^A-Z0-9\-\/\s]/g, '').trim();
    if (compact.length >= 11 && /^[A-Z]{2}/.test(compact) && /\d{6,}/.test(compact.replace(/\D/g, ''))) {
      const stateCode = compact.slice(0, 2);
      if (VALID_INDIAN_STATE_CODES.has(stateCode)) {
        return compact;
      }
    }
  }

  return null;
}

function findDrivingLicenceNumber(
  lines: string[],
  text: string,
  country: CountryContext
): string | null {
  if (country === 'India') {
    return findIndianDrivingLicenceNumber(lines, text);
  }

  if (country === 'United Kingdom') {
    const ukLabeled = matchLabeledLine(lines, [
      /^(?:5\.|Licen[cs]e\s*No\.?|Driving\s*Licen[cs]e\s*No\.?|Driver\s*No\.?)\s*[:\-]?\s*(.*)$/i
    ]);
    if (ukLabeled) {
      const m = ukLabeled.toUpperCase().match(/\b([A-Z9]{5,6}\d{6}[A-Z9]{2}[A-Z0-9]{2,3}(?:\s+\d{2})?)\b/);
      if (m) return m[1].replace(/\s+/g, ' ').trim();
    }
    const ukInline = text.toUpperCase().match(/\b([A-Z9]{5,6}\d{6}[A-Z9]{2}[A-Z0-9]{2,3}(?:\s+\d{2})?)\b/);
    if (ukInline) return ukInline[1].replace(/\s+/g, ' ').trim();
  }

  if (country === 'United States' || country === 'Canada') {
    const usLabeled = matchLabeledLine(lines, [
      /(?:DLN|DL\s*No\.?|D\.L\.?\s*No\.?|Driver'?s?\s*Licen[cs]e\s*(?:No\.?|Number)|Operator\s*Licen[cs]e\s*(?:No\.?|Number)|Lic(?:ense)?\s*No\.?|\bDL)\s*[:\-#]?\s*(.*)$/i
    ]);
    if (usLabeled) {
      const m = usLabeled.toUpperCase().match(/\b([A-Z0-9][A-Z0-9\-]{4,22})\b/);
      if (m && /\d{3,}/.test(m[1])) return m[1];
    }
  }

  if (country === 'United Arab Emirates') {
    const uaeLabeled = matchLabeledLine(lines, [
      /(?:Licen[cs]e\s*(?:No\.?|Number)|DL\s*(?:No\.?|Number)|Driving\s*Licen[cs]e\s*No\.?)\s*[:\-]?\s*(.*)$/i,
      /(?:Traffic\s*Code(?:\s*No\.?)?)\s*[:\-]?\s*(.*)$/i
    ]);
    if (uaeLabeled) {
      const m = uaeLabeled.toUpperCase().match(/\b([A-Z0-9][A-Z0-9\-\/]{4,22})\b/);
      if (m && /\d{3,}/.test(m[1])) return m[1];
    }
  }

  if (country === 'International') {
    const idpLabeled = matchLabeledLine(lines, [
      /(?:IDP\s*No\.?|Permit\s*(?:No\.?|Number)|International\s*Driving\s*Permit\s*(?:No\.?|Number)|Licen[cs]e\s*No\.?)\s*[:\-#]?\s*(.*)$/i
    ]);
    if (idpLabeled) {
      const m = idpLabeled.toUpperCase().match(/\b([A-Z0-9][A-Z0-9\-\/]{4,28})\b/);
      if (m && /\d{2,}/.test(m[1])) return m[1];
    }
  }

  return null;
}

function toAlphaChar(ch: string): { char: string; repaired: boolean } | null {
  if (/[A-Z]/.test(ch)) return { char: ch, repaired: false };
  switch (ch) {
    case '0':
      return { char: 'O', repaired: true };
    case '1':
      return { char: 'I', repaired: true };
    case '2':
      return { char: 'Z', repaired: true };
    case '4':
      return { char: 'A', repaired: true };
    case '5':
      return { char: 'S', repaired: true };
    case '6':
      return { char: 'G', repaired: true };
    case '8':
      return { char: 'B', repaired: true };
    default:
      return null;
  }
}

function toDigitChar(ch: string): { char: string; repaired: boolean } | null {
  if (/[0-9]/.test(ch)) return { char: ch, repaired: false };
  switch (ch) {
    case 'O':
    case 'Q':
    case 'D':
      return { char: '0', repaired: true };
    case 'I':
    case 'L':
      return { char: '1', repaired: true };
    case 'Z':
      return { char: '2', repaired: true };
    case 'S':
      return { char: '5', repaired: true };
    case 'G':
      return { char: '6', repaired: true };
    case 'B':
      return { char: '8', repaired: true };
    default:
      return null;
  }
}

function tryRepairPanToken(token: string, nearPanHeader: boolean): { pan: string; repairs: number } | null {
  const clean = token.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 10) return null;

  const rawDigitCount = clean
    .slice(5, 9)
    .split('')
    .filter((c) => /[0-9]/.test(c)).length;
  if (rawDigitCount < (nearPanHeader ? 1 : 2)) {
    return null;
  }

  let repaired = '';
  let repairs = 0;

  for (let i = 0; i < 10; i += 1) {
    const ch = clean[i];
    if (i < 5 || i === 9) {
      const res = toAlphaChar(ch);
      if (!res) return null;
      repaired += res.char;
      if (res.repaired) repairs += 1;
    } else {
      const res = toDigitChar(ch);
      if (!res) return null;
      repaired += res.char;
      if (res.repaired) repairs += 1;
    }
  }

  if (!PAN_ENTITY_CODES.has(repaired[3])) {
    return null;
  }

  const maxRepairs = nearPanHeader ? 3 : 2;
  if (repairs > maxRepairs) {
    return null;
  }

  return { pan: repaired, repairs };
}

function findPanNumber(lines: string[], text: string): string | null {
  const exactMatch = text.toUpperCase().match(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/);
  if (exactMatch) {
    return exactMatch[1];
  }

  let best: { pan: string; repairs: number; nearHeader: boolean } | null = null;
  for (let i = 0; i < lines.length; i += 1) {
    const windowText = [lines[i - 1] ?? '', lines[i], lines[i + 1] ?? ''].join(' ');
    const nearHeader = /(?:PERMANENT\s*ACCOUNT|INCOME\s*TAX|\bPAN\b|E-?PAN)/i.test(windowText);
    const tokens = lines[i].toUpperCase().split(/[\s,;:()]+/);
    for (const tok of tokens) {
      const attempt = tryRepairPanToken(tok, nearHeader);
      if (!attempt) continue;
      if (
        !best ||
        attempt.repairs < best.repairs ||
        (attempt.repairs === best.repairs && nearHeader && !best.nearHeader)
      ) {
        best = { ...attempt, nearHeader };
      }
    }
  }

  return best ? best.pan : null;
}

function findInternationalTaxId(lines: string[]): string | null {
  const labeled = matchLabeledLine(lines, [
    /(?:Tax\s*Identification\s*(?:No\.?|Number)|\bTIN\b|\bEIN\b|\bUTR\b)\s*[:\-#]?\s*(.*)$/i
  ]);
  if (!labeled) return null;
  const match = labeled.toUpperCase().match(/\b([A-Z0-9][A-Z0-9\-]{5,20})\b/);
  if (match && /\d{4,}/.test(match[1])) {
    return match[1];
  }
  return null;
}

function findVehicleRegistrationNumber(
  lines: string[],
  text: string,
  country: CountryContext,
  allowNoSeries = false
): string | null {
  const labeled = matchLabeledLine(lines, [
    /(?:Traffic\s*Plate\s*No\.?|Registration\s*Mark|Regn?\.?\s*No\.?|Registration\s*(?:No\.?|Number)|Reg\.?\s*(?:No\.?|Number)|Vehicle\s*(?:Regn?\.?\s*)?(?:No\.?|Number)|Licen[cs]e\s*Plate(?:\s*No\.?)?|Plate\s*(?:No\.?|Number)|Tag\s*(?:No\.?|Number))\s*[:\-#]?\s*(.*)$/i
  ]);

  const tryMatchIn = (source: string, isLabeled: boolean): string | null => {
    const upper = source.toUpperCase();

    if (country === 'United Kingdom') {
      const ukStd = upper.match(/\b([A-Z]{2}\d{2}\s?[A-Z]{3})\b/);
      if (ukStd) return ukStd[1].replace(/\s+/g, ' ').trim();
      if (isLabeled) {
        const ukOlder = upper.match(/\b([A-Z]\d{1,3}\s?[A-Z]{3}|[A-Z]{3}\s?\d{1,3}[A-Z])\b/);
        if (ukOlder) return ukOlder[1].replace(/\s+/g, ' ').trim();
      }
      return null;
    }

    if (country === 'United States' || country === 'Canada') {
      if (isLabeled) {
        const plateMatch = upper.match(/\b([A-Z0-9][A-Z0-9\-\s]{1,9}[A-Z0-9])\b/);
        if (plateMatch) {
          const val = plateMatch[1].replace(/\s+/g, ' ').trim();
          if (/\d/.test(val) || (val.length >= 4 && val.length <= 8 && !NON_PLATE_3LETTER_WORDS.has(val))) {
            return val;
          }
        }
      }
      return null;
    }

    if (country === 'United Arab Emirates') {
      if (isLabeled) {
        const uaeMatch = upper.match(/\b((?:[A-Z]{1,3}\s+)?(?:\d{1,2}\s+)?\d{1,6}|[A-Z]{1,3}[-\s]?\d{1,6})\b/);
        if (uaeMatch) {
          return uaeMatch[1].replace(/\s+/g, ' ').trim();
        }
      }
      return null;
    }

    if (country === 'International') {
      if (isLabeled) {
        const intlMatch = upper.match(/\b([A-Z0-9][A-Z0-9\-\s]{3,14})\b/);
        if (intlMatch && /\d/.test(intlMatch[1])) {
          return intlMatch[1].replace(/\s+/g, ' ').trim();
        }
      }
      return null;
    }

    // India: BH-series first (e.g. 22 BH 1234 AA)
    const bhMatch = upper.match(/\b(\d{2}[-\s]?BH[-\s]?\d{4}[-\s]?[A-Z]{1,2})\b/);
    if (bhMatch) {
      return bhMatch[1].replace(/\s+/g, ' ').trim();
    }

    // Modern & Delhi category-spaced Indian plates (also labeled KA 01 1234)
    const stdRe = isLabeled || allowNoSeries
      ? /\b([A-Z]{2}[-\s]?\d{1,2}(?:[-\s]?[A-Z]{1,3}){0,2}[-\s]?\d{1,4})\b/g
      : /\b([A-Z]{2}[-\s]?\d{1,2}(?:[-\s]?[A-Z]{1,3}){1,2}[-\s]?\d{1,4})\b/g;

    let match: RegExpExecArray | null;
    while ((match = stdRe.exec(upper)) !== null) {
      const candidate = match[1].replace(/\s+/g, ' ').trim();
      const stateCode = candidate.slice(0, 2);
      if (!VALID_INDIAN_STATE_CODES.has(stateCode)) continue;
      const digitsOnly = candidate.replace(/\D/g, '');
      if (digitsOnly.length > 6) continue;
      return candidate;
    }

    // Legacy Indian pre-1989 3-letter series (e.g. MYA 1234, BMA 4567, DLI 1234, TMN 4321)
    const legacyRe = /\b([A-Z]{3}[-\s]?\d{1,4})\b/g;
    while ((match = legacyRe.exec(upper)) !== null) {
      const candidate = match[1].replace(/\s+/g, ' ').trim();
      const prefix = candidate.slice(0, 3);
      if (NON_PLATE_3LETTER_WORDS.has(prefix)) continue;
      if (isLabeled || LEGACY_3LETTER_PLATE_PREFIXES.has(prefix)) {
        return candidate;
      }
    }

    return null;
  };

  if (labeled) {
    const fromLabeled = tryMatchIn(labeled, true);
    if (fromLabeled) return fromLabeled;
  }

  return tryMatchIn(text, false);
}

function findPermitNumber(lines: string[], text: string): string | null {
  const labeled = matchLabeledLine(lines, [
    /(?:Permit\s*No\.?|Permit\s*Number|P\.?\s*No\.?|Auth(?:orisation|orization)?\s*No\.?|Operator\s*Licen[cs]e\s*No\.?|MCP\s*No\.?)\s*[:\-]?\s*(.*)$/i
  ]);
  if (labeled) {
    const cleaned = labeled.toUpperCase().replace(/\s+/g, ' ').trim();
    if (/^[A-Z0-9][A-Z0-9\s\/\-]{4,36}$/.test(cleaned) && /\d{2,}/.test(cleaned)) {
      return cleaned;
    }
  }

  const permitRegexes = [
    /\b((?:NP|[A-Z]{2}\d{0,2})[-\/](?:[A-Z0-9]{1,6}[-\/]){1,3}\d{2,6})\b/gi,
    /\b((?:NP|[A-Z]{2}\d{0,2})\s+(?:19|20)\d{2}\s+[A-Z]{1,4}\s+\d{2,6})\b/gi
  ];
  for (const permitRegex of permitRegexes) {
    let m: RegExpExecArray | null;
    while ((m = permitRegex.exec(text.toUpperCase())) !== null) {
      const token = m[1].replace(/\s+/g, ' ').trim();
      if (/^\d{2}[\/\-]\d{2}[\/\-]\d{4}$/.test(token)) continue;
      if (/^(?:FC|FI|IN|RC|DL|RT|TX|PO)[\/\-]/i.test(token)) continue;
      return token;
    }
  }

  return null;
}

function mapCategoryHintToDocType(hint?: string): OcrDocumentType | null {
  if (!hint) return null;
  const h = hint.toLowerCase().trim();
  if (h.includes('driving') || h.includes('driver') || h.includes('(dl)') || h === 'dl') {
    return 'Driving Licence';
  }
  if (h.includes('aadhaar') || h.includes('aadhar') || h.includes('uidai')) {
    return 'Aadhaar Card';
  }
  if (h.includes('pan')) return 'PAN Card';
  if (h.includes('registration') || h.includes('(rc)') || h === 'rc') {
    return 'Registration Certificate (RC)';
  }
  if (h.includes('permit')) return 'Permit';
  if (h.includes('fitness') || h.includes('mot')) return 'Fitness Certificate';
  if (h.includes('insurance')) return 'Insurance';
  if (h.includes('road tax') || h === 'tax') return 'Road Tax';
  return null;
}

function classifyDocumentType(
  text: string,
  lines: string[],
  country: CountryContext,
  hint?: string
): OcrDocumentType {
  const upper = text.toUpperCase();
  const scores: Record<OcrDocumentType, number> = {
    'Driving Licence': 0,
    'PAN Card': 0,
    'Aadhaar Card': 0,
    'Registration Certificate (RC)': 0,
    Permit: 0,
    'Fitness Certificate': 0,
    Insurance: 0,
    'Road Tax': 0,
    'Other Document': 0
  };

  const hintType = mapCategoryHintToDocType(hint);
  if (hintType) {
    scores[hintType] += 3;
  }

  const isIdp = isInternationalDrivingPermit(upper);
  const hasExplicitRoadTaxHeader =
    /ROAD\s*TAX|MOTOR\s*VEHICLE\s*TAX|TAX\s*RECEIPT|VEHICLE\s*EXCISE\s*DUTY|\bVED\b|ROAD\s*TOLL\s*TAX/.test(upper);
  const hasExplicitFitnessHeader =
    /FITNESS\s*CERTIFICATE|CERTIFICATE\s*OF\s*FITNESS|\bFORM\s*38A?\b|\bMOT\s+TEST(?:\s+CERTIFICATE)?\b|VEHICLE\s*(?:INSPECTION|TESTING)\s*CERTIFICATE|SAFETY\s*(?:AND|&|\/)?\s*EMISSIONS\s+INSPECTION/.test(
      upper
    );
  const hasExplicitInsuranceHeader =
    /CERTIFICATE\s*OF\s*INSURANCE|INSURANCE\s+IDENTIFICATION\s+CARD|MOTOR\s+INSURANCE|MOTOR\s+POLICY|VEHICLE\s+INSURANCE/.test(
      upper
    );
  const hasExplicitRcHeader =
    /CERTIFICATE\s*OF\s*REGISTRATION|REGISTRATION\s*CERTIFICATE|\bFORM\s*23A?\b|\bV5C\b|CERTIFICATE\s*OF\s*TITLE|\bMULKIYA\b|VEHICLE\s+REGISTRATION/.test(
      upper
    );

  // PAN Card / Tax ID signals
  if (/INCOME\s*TAX\s*DEPARTMENT|PERMANENT\s*ACCOUNT\s*NUMBER|\bNSDL\b|\bUTIITSL\b|\bE-?PAN\b/.test(upper)) {
    scores['PAN Card'] += 6;
  }
  if (findPanNumber(lines, text)) {
    scores['PAN Card'] += 5;
  } else if (findInternationalTaxId(lines)) {
    scores['PAN Card'] += 5;
  }

  // Aadhaar Card signals
  if (/UNIQUE\s*IDENTIFICATION|\bUIDAI\b|\bAADHAAR\b|\bAADHAR\b|ENROL?MENT\s*NO|MERA\s+AADHAAR/.test(upper)) {
    scores['Aadhaar Card'] += 6;
  }
  if (/(?<!\d\s)\b(?:\d{4}|[X*]{4})\s+(?:\d{4}|[X*]{4})\s+\d{4}\b(?!\s+\d{4})/.test(upper)) {
    scores['Aadhaar Card'] += 4;
  }

  // Driving Licence signals (including IDP & US/UK/UAE)
  if (isIdp) {
    scores['Driving Licence'] += 8;
  }
  if (
    /DRIVING\s*LICEN[CS]E|DRIVER'?S?\s*LICENSE|INDIAN\s*UNION\s*DRIVING|\bSARATHI\b|\bDVLA\b|VALID(?:ITY|\s*TILL)\s*\(NT\)|VALID(?:ITY|\s*TILL)\s*\(TR\)|AUTHORIS(?:ED|ATION)\s*TO\s*DRIVE|\bCOV\b/.test(
      upper
    ) &&
    !/\bV5C\b|\bVEHICLE\s+EXCISE\s+DUTY\b/.test(upper)
  ) {
    scores['Driving Licence'] += 6;
  }
  if (/\bOPERATOR\s+LICENSE\b/.test(upper) && /\b(?:DMV|DOB|ISS|EXP|CLASS)\b/.test(upper)) {
    scores['Driving Licence'] += 6;
  }
  if (/\b(?:MCWG|MCWOG|LMV-?TR|BLOOD\s*GROUP)\b/.test(upper)) {
    scores['Driving Licence'] += 2;
  }
  if (country === 'United States' && /\bDLN\b/.test(upper) && /\b(?:DOB|ISS|EXP)\b/.test(upper)) {
    scores['Driving Licence'] += 5;
  }
  if (findDrivingLicenceNumber(lines, text, country)) {
    scores['Driving Licence'] += 4;
  }

  // Registration Certificate (RC) signals
  if (hasExplicitRcHeader) {
    scores['Registration Certificate (RC)'] += 7;
  }
  if (/\bREGISTERING\s+AUTHORITY\b|\bVEHICLE\s+LICENSE\b/.test(upper) && !/DRIVING\s*LICEN[CS]E/.test(upper)) {
    scores['Registration Certificate (RC)'] += 4;
  }
  if (
    !hasExplicitRoadTaxHeader &&
    /CHASSIS\s*NO|ENGINE\s*NO|UNLADEN\s*WEIGHT|CUBIC\s*CAPACITY|FUEL\s*USED|SEATING\s*CAPACITY/.test(upper)
  ) {
    scores['Registration Certificate (RC)'] += 3;
  }
  if (
    !hasExplicitRoadTaxHeader &&
    !hasExplicitInsuranceHeader &&
    !hasExplicitFitnessHeader &&
    /\bREGN?\.?\s*NO\b/.test(upper) &&
    findVehicleRegistrationNumber(lines, text, country)
  ) {
    scores['Registration Certificate (RC)'] += 2;
  }

  // Permit signals (suppressed when IDP matched)
  if (!isIdp && !hasExplicitRoadTaxHeader) {
    if (
      /\bPERMIT\b|CONTRACT\s*CARRIAGE|GOODS\s*CARRIAGE|NATIONAL\s*PERMIT|STAGE\s*CARRIAGE|TOURIST\s*PERMIT|AREA\s*OF\s*OPERATION|MOTOR\s*CARRIER\s*PERMIT|OPERATING\s*PERMIT|\bOPERATOR\s+LICENCE\b/.test(
        upper
      )
    ) {
      scores.Permit += 6;
    }
    if (findPermitNumber(lines, text)) {
      scores.Permit += 3;
    }
  }

  // Fitness Certificate signals
  if (hasExplicitFitnessHeader) {
    scores['Fitness Certificate'] += 8;
  }
  if (
    !hasExplicitRoadTaxHeader &&
    /NEXT\s*INSPECTION|INSPECTING\s*AUTHORITY|AUTOMATED\s+TESTING\s+STATION|\bTASJEEL\b|\bADNOC\b|\bDVSA\b/.test(upper)
  ) {
    scores['Fitness Certificate'] += 3;
  }

  // Insurance signals
  if (hasExplicitInsuranceHeader) {
    scores.Insurance += 8;
  }
  if (
    !hasExplicitRoadTaxHeader &&
    (/\bINSURER\b|POLICY\s*(?:NO|NUMBER)|THIRD\s*PARTY|OWN\s*DAMAGE|COMPREHENSIVE|PACKAGE\s*POLICY|COVER\s*NOTE/.test(
      upper
    ) ||
      /\bINSURANCE\b(?!\s+(?:VALID|UPTO|TILL|EXPIRY))/.test(upper))
  ) {
    scores.Insurance += 6;
  }

  // Road Tax signals
  if (hasExplicitRoadTaxHeader) {
    scores['Road Tax'] += 8;
  }
  if (/TAX\s*PAID|QUARTERLY\s*TAX|LIFE\s*TIME\s*TAX|LIFETIME\s*TAX|ONE\s*TIME\s*TAX|ANNUAL\s*TAX|TAX\s*VALID\s*UPTO/.test(upper)) {
    scores['Road Tax'] += 4;
  }

  // Explicit priority order so Insurance / Fitness / Road Tax break ties ahead of RC
  const priorityOrder: OcrDocumentType[] = [
    'Road Tax',
    'Insurance',
    'Fitness Certificate',
    'Driving Licence',
    'PAN Card',
    'Aadhaar Card',
    'Permit',
    'Registration Certificate (RC)'
  ];

  let bestType: OcrDocumentType = 'Other Document';
  let bestScore = 0;

  for (const docType of priorityOrder) {
    if (scores[docType] > bestScore) {
      bestScore = scores[docType];
      bestType = docType;
    }
  }

  return bestScore >= 3 ? bestType : 'Other Document';
}

function pushField(
  fields: OcrExtractedField[],
  key: string,
  label: string,
  value: string | null | undefined,
  uppercase = false
): void {
  let cleaned = value ? cleanFieldValue(value) : '';
  if (!cleaned) return;
  if (uppercase) {
    cleaned = cleaned.toUpperCase();
  }
  if (fields.some((f) => f.key === key)) return;
  fields.push({ key, label, value: cleaned });
}

function detectIndianStateFromText(text: string): string | null {
  const upper = text.toUpperCase();
  const headerMatch = upper.match(
    /(?:GOVERNMENT\s+OF|GOVT\.?\s+OF|TRANSPORT\s+DEPARTMENT(?:,|\s+OF)?|STATE\s+OF)\s+([A-Z\s&]{3,32})/
  );
  const candidateBlock = headerMatch ? headerMatch[1] : upper;
  for (const [re, label] of INDIAN_STATE_NAME_TO_LABEL) {
    if (re.test(candidateBlock)) return label;
  }
  if (headerMatch) {
    for (const [re, label] of INDIAN_STATE_NAME_TO_LABEL) {
      if (re.test(upper)) return label;
    }
  }
  return null;
}

function detectUsStateFromText(text: string, dlNo?: string | null): string | null {
  const upper = text.toUpperCase();
  for (const [re, label] of US_STATE_FULL_NAME_MAP) {
    if (re.test(upper)) return label;
  }
  if (dlNo) {
    const prefix = dlNo.toUpperCase().slice(0, 2);
    if (/^[A-Z]{2}$/.test(prefix) && US_STATE_NAME_MAP[prefix]) {
      return US_STATE_NAME_MAP[prefix];
    }
  }
  const stateLine = upper.match(/\bSTATE\s*[:\-]?\s*([A-Z]{2})\b/);
  if (stateLine && US_STATE_NAME_MAP[stateLine[1]]) {
    return US_STATE_NAME_MAP[stateLine[1]];
  }
  return null;
}

function detectUaeEmirate(text: string): string | null {
  const upper = text.toUpperCase();
  for (const [re, label] of UAE_EMIRATES) {
    if (re.test(upper)) return label;
  }
  return null;
}

function parseDrivingLicence(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const allowMmDd = country === 'United States';
  const dlNo = findDrivingLicenceNumber(lines, text, country);
  pushField(fields, 'dlNumber', 'DL Number', dlNo, true);

  let stateLabel: string | null = null;
  if (country === 'India') {
    if (dlNo) {
      const code = dlNo.startsWith('P/DL/') ? dlNo.slice(5, 7) : dlNo.slice(0, 2);
      if (STATE_NAME_MAP[code]) {
        stateLabel = STATE_NAME_MAP[code];
      }
    }
    if (!stateLabel) {
      stateLabel = detectIndianStateFromText(text);
    }
    if (!stateLabel) {
      const stateMatch = text.match(/GOVERNMENT\s+OF\s+([A-Z][A-Z\s]{2,24})/i);
      if (stateMatch) stateLabel = cleanFieldValue(stateMatch[1]);
    }
  } else if (country === 'United States') {
    stateLabel = detectUsStateFromText(text, dlNo) ?? 'United States';
  } else if (country === 'United Kingdom') {
    stateLabel = 'United Kingdom (DVLA)';
  } else if (country === 'United Arab Emirates') {
    stateLabel = detectUaeEmirate(text) ?? 'United Arab Emirates';
  } else if (country === 'Canada') {
    stateLabel = 'Canada';
  } else {
    const convMatch = text.match(/\b(1949|1968)\b/);
    stateLabel = convMatch ? `International (${convMatch[1]} Convention)` : 'International';
  }
  pushField(fields, 'state', 'State / Region', stateLabel);

  // Holder Name (handle US FN/LN and UK 1./2. numbered lines)
  let holderName = matchLabeledLine(lines, [
    /^(?:Holder\s*Name|Name\s*of\s*Holder|Licence\s*Holder|Full\s*Name|Name)\s*[:\-]\s*(.*)$/i,
    /^(?:Name)\s+([A-Za-z][A-Za-z.\s]{2,50})$/i
  ]);
  if (!holderName && country === 'United Kingdom') {
    const surname = matchLabeledLine(lines, [/^(?:1\.|Surname)\s*[:\-]?\s*(.*)$/i]);
    const given = matchLabeledLine(lines, [/^(?:2\.|Given\s*Names?)\s*[:\-]?\s*(.*)$/i]);
    if (given && surname) holderName = `${given} ${surname}`;
    else if (surname || given) holderName = given || surname;
  }
  if (!holderName && (country === 'United States' || country === 'Canada')) {
    const fn = matchLabeledLine(lines, [/^(?:\d+\s*)?(?:FN|First\s*Name)\s*[:\-]\s*(.*)$/i]);
    const ln = matchLabeledLine(lines, [/^(?:\d+\s*)?(?:LN|Last\s*Name|Surname)\s*[:\-]\s*(.*)$/i]);
    if (fn && ln) holderName = `${fn} ${ln}`;
    else if (ln || fn) holderName = fn || ln;
  }
  pushField(fields, 'holderName', 'Holder Name', holderName);

  const fatherName = matchLabeledLine(lines, [
    /(?:Father\s*\/?\s*(?:Spouse|Husband)\s*Name|Father'?s?\s*Name|S\s*\/\s*D\s*\/\s*W(?:\s*of)?|S\s*\/\s*W\s*\/\s*D(?:\s*of)?|S\s*\/\s*o|D\s*\/\s*o|W\s*\/\s*o|Son\s*\/\s*Daughter\s*\/\s*Wife\s*of)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'fatherSpouseName', 'Father / Spouse Name', fatherName);

  const dob = extractLabeledDate(
    lines,
    [/^(?:3\.|Date\s*of\s*Birth|D\.?\s*O\.?\s*B\.?|Birth\s*Date|\bDOB\b)\s*[:\-]?\s*(.*)$/i],
    allowMmDd
  );
  pushField(fields, 'dateOfBirth', 'Date of Birth', dob);

  const issueDate = extractLabeledDate(
    lines,
    [
      /^(?:4a\.|Date\s*of\s*(?:First\s*)?Issue|First\s*Issue|D\.?\s*O\.?\s*I\.?|\bDOI\b|Issue\s*Date|Issued\s*On|\bISS\b)\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'issueDate', 'Issue Date', issueDate);

  let validNt = extractLabeledDate(
    lines,
    [
      /(?:Valid(?:ity|\s*(?:Till|Upto|To))\s*\(?\s*NT\s*\)?|NT\s*Valid(?:ity|\s*Till|\s*Upto)?|Non[-\s]*Transport\s*Valid(?:ity|\s*Till|\s*Upto)?)\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  const validTr = extractLabeledDate(
    lines,
    [
      /(?:Valid(?:ity|\s*(?:Till|Upto|To))\s*\(?\s*TR\s*\)?|TR\s*Valid(?:ity|\s*Till|\s*Upto)?|Transport\s*Valid(?:ity|\s*Till|\s*Upto)?)\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  if (!validNt) {
    const genericValid = extractLabeledDate(
      lines,
      [
        /^(?:4b\.|Valid\s*(?:Till|Upto|Until|To)|Validity|Expiry\s*Date|Expiration\s*Date|\bEXP\b)\s*[:\-]?\s*(.*)$/i
      ],
      allowMmDd
    );
    if (genericValid && genericValid !== validTr) {
      validNt = genericValid;
    }
  }
  pushField(fields, 'validTillNt', 'Valid Till (NT)', validNt);
  pushField(fields, 'validTillTr', 'Valid Till (TR)', validTr);

  let cov = matchLabeledLine(lines, [
    /^(?:9\.\s*|(?:Class\s*of\s*Vehicles?|Vehicle\s*Class(?:es)?|Vehicle\s*Categories|Categories|\bCOV\b|Authorised\s*to\s*Drive|Class)\s*[:\-])\s*(.*)$/i
  ]);
  if (!cov && country === 'India') {
    const covTokens = Array.from(
      new Set(
        text
          .toUpperCase()
          .match(/\b(?:MCWG|MCWOG|LMV-TR|LMV-CAB|LMV|TRANS|HMV|MGV|HGV|3W-CAB|3W-NT|PSV|E-RICK)\b/g) ?? []
      )
    );
    if (covTokens.length > 0) {
      cov = covTokens.join(', ');
    }
  }
  pushField(fields, 'vehicleClasses', 'Vehicle Classes', cov, true);

  let bloodGroup: string | null = null;
  const bgRaw = matchLabeledLine(lines, [/(?:Blood\s*Group|B\.?\s*G\.?|Blood)\s*[:\-]?\s*(.*)$/i]);
  if (bgRaw) {
    const m = bgRaw
      .toUpperCase()
      .match(/\b(AB|A|B|O)\s*([+-]|VE|POS(?:ITIVE)?|NEG(?:ATIVE)?)?(?=\s|$|[,;.)])/);
    if (m) {
      const sign = m[2]?.includes('-') || m[2]?.includes('NEG') ? '-' : m[2] ? '+' : '';
      bloodGroup = `${m[1]}${sign}`;
    }
  }
  pushField(fields, 'bloodGroup', 'Blood Group', bloodGroup, true);

  let authority = matchLabeledLine(lines, [
    /^(?:4c\.\s*|(?:Issuing\s*Authority|Licensing\s*Authority|L\.?\s*A\.?|Issued\s*By)\s*[:\-])\s*(.*)$/i
  ]);
  if (!authority) {
    if (country === 'United Kingdom' && /\bDVLA\b/i.test(text)) {
      authority = 'DVLA';
    } else if (country === 'United Arab Emirates' && /\b(?:RTA|ROADS\s+AND\s+TRANSPORT\s+AUTHORITY)\b/i.test(text)) {
      authority = 'Roads and Transport Authority (RTA)';
    }
  }
  pushField(fields, 'issuingAuthority', 'Issuing Authority', authority);

  return fields;
}

function parsePanCard(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const pan = findPanNumber(lines, text);
  const intlTaxId = !pan ? findInternationalTaxId(lines) : null;
  const effectiveId = pan ?? intlTaxId;
  pushField(fields, 'panNumber', 'PAN Number', effectiveId, true);

  let panCategory: string | null = null;
  if (pan && pan.length === 10 && PAN_ENTITY_CATEGORY_MAP[pan[3]]) {
    panCategory = PAN_ENTITY_CATEGORY_MAP[pan[3]];
  } else if (intlTaxId) {
    if (/\bEIN\b/i.test(text)) panCategory = 'Employer / Business';
    else if (/\bUTR\b|\bTIN\b/i.test(text)) panCategory = 'Taxpayer';
  }
  pushField(fields, 'panCategory', 'Entity Category', panCategory);

  const allowMmDd = country === 'United States';
  let holderName = matchLabeledLine(lines, [
    /^(?:Name|Holder\s*Name|Taxpayer\s*Name)\s*[:\-]?\s*(.*)$/i
  ]);
  let fatherName = matchLabeledLine(lines, [
    /^(?:Father'?s?\s*Name|Father\s*Name)\s*[:\-]?\s*(.*)$/i
  ]);
  let dob = extractLabeledDate(
    lines,
    [/(?:Date\s*of\s*Birth|D\.?\s*O\.?\s*B\.?)\s*[:\-]?\s*(.*)$/i],
    allowMmDd
  );

  // Positional fallback for classic unlabeled NSDL/UTIITSL PAN cards
  if (!holderName || !fatherName || !dob) {
    const dobLineIdx = lines.findIndex((l) => Boolean(extractDateFromString(l, { allowMmDd })));
    if (!dob && dobLineIdx >= 0) {
      dob = extractDateFromString(lines[dobLineIdx], { allowMmDd });
    }

    const headerIdx = lines.findIndex((l) =>
      /(?:INCOME\s*TAX\s*DEPARTMENT|GOVT\.?\s*OF\s*INDIA|GOVERNMENT\s*OF\s*INDIA)/i.test(l)
    );

    const candidateNameLines = lines.filter((line, idx) => {
      if (headerIdx >= 0 && idx <= headerIdx) return false;
      if (dobLineIdx >= 0 && idx >= dobLineIdx) return false;
      if (isLikelyHeaderOrNoise(line)) return false;
      if (effectiveId && line.toUpperCase().includes(effectiveId)) return false;
      if (/\d/.test(line)) return false;
      if (/^(?:Name|Father'?s?\s*Name|Date\s*of\s*Birth|Permanent\s*Account)/i.test(line)) return false;
      return /^[A-Za-z][A-Za-z.\s']{2,55}$/.test(line);
    });

    if (!holderName && candidateNameLines.length >= 1) {
      holderName = candidateNameLines[0];
    }
    if (!fatherName && candidateNameLines.length >= 2) {
      fatherName = candidateNameLines[1];
    }
  }

  pushField(fields, 'holderName', 'Holder Name', holderName);
  pushField(fields, 'fatherName', "Father's Name", fatherName);
  pushField(fields, 'dateOfBirth', 'Date of Birth', dob);

  return fields;
}

function parseRegistrationCertificate(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const allowMmDd = country === 'United States';

  const regNo = findVehicleRegistrationNumber(lines, text, country, true);
  pushField(fields, 'registrationNumber', 'Registration Number', regNo, true);

  const ownerName = matchLabeledLine(lines, [
    /(?:Registered\s*(?:Keeper|Owner)|Owner\s*Name|Name\s*of\s*Owner|Keeper|Owner)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'ownerName', 'Owner Name', ownerName);

  const chassisRaw = matchLabeledLine(lines, [
    /(?:VIN\s*\/\s*Chassis(?:\s*No\.?)?|Chassis\s*(?:No\.?|Number)|Chasis\s*No\.?|CH\.?\s*NO\.?|Vehicle\s*Identification\s*Number|\bVIN\b)\s*[:\-]?\s*(.*)$/i
  ]);
  const chassisMatch = chassisRaw?.toUpperCase().match(/\b([A-Z0-9]{8,25})\b/);
  pushField(fields, 'chassisNumber', 'Chassis Number', chassisMatch ? chassisMatch[1] : null, true);

  const engineRaw = matchLabeledLine(lines, [
    /(?:Engine\s*(?:\/\s*Motor\s*)?(?:No\.?|Number)|ENG\.?\s*NO\.?)\s*[:\-]?\s*(.*)$/i
  ]);
  const engineMatch = engineRaw?.toUpperCase().match(/\b([A-Z0-9\-]{6,25})\b/);
  pushField(fields, 'engineNumber', 'Engine Number', engineMatch ? engineMatch[1] : null, true);

  let fuel = matchLabeledLine(lines, [
    /(?:Fuel\s*Used|Fuel\s*Type|Type\s*of\s*Fuel|Fuel)\s*[:\-]?\s*(.*)$/i
  ]);
  if (!fuel) {
    const fuelMatch = text
      .toUpperCase()
      .match(/\b(PETROL\/CNG|PETROL\/LPG|PETROL|DIESEL|ELECTRIC|BOV|CNG|LPG|HYBRID|BIFUEL)\b/);
    if (fuelMatch) fuel = fuelMatch[1];
  }
  pushField(fields, 'fuelType', 'Fuel Type', fuel, true);

  const vehicleClass = matchLabeledLine(lines, [
    /(?:Vehicle\s*Class|Class\s*of\s*Vehicle|Maker'?s?\s*Class|Vehicle\s*Category|Taxation\s*Class|Body\s*Type)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'vehicleClass', 'Vehicle Class', vehicleClass);

  let makerModel = matchLabeledLine(lines, [
    /(?:Year\s*\/\s*Make\s*\/\s*Model|Maker\s*\/\s*Model|Make\s*\/\s*Model|Maker'?s?\s*Name|Manufacturer|Maker|Model)\s*[:\-]?\s*(.*)$/i
  ]);
  if (!makerModel) {
    const makeOnly = matchLabeledLine(lines, [/^Make\s*[:\-]\s*(.*)$/i]);
    const modelOnly = matchLabeledLine(lines, [/^Model\s*[:\-]\s*(.*)$/i]);
    if (makeOnly && modelOnly) makerModel = `${makeOnly} ${modelOnly}`;
    else makerModel = makeOnly ?? modelOnly;
  }
  pushField(fields, 'makerModel', 'Maker / Model', makerModel);

  const regDate = extractLabeledDate(
    lines,
    [
      /(?:Date\s*of\s*First\s*Registration|Regn?\.?\s*Date|Date\s*of\s*Regn?\.?|Registration\s*Date|Reg\.?\s*Date|Issue\s*Date|Date\s*Issued)\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'registrationDate', 'Registration Date', regDate);

  const validUpto = extractLabeledDate(
    lines,
    [
      /(?:Regn?\.?\s*Valid(?:ity|\s*Upto)?|Fitness\s*Valid\s*Upto|Fitness\s*Upto|Valid\s*Upto|Valid\s*Till|Expiration\s*Date|Expiry\s*Date|Expires)\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'validUpto', 'Valid / Fitness Upto', validUpto);

  let authority = matchLabeledLine(lines, [
    /(?:Registering\s*Authority|Issuing\s*Authority|\bRTO\b)\s*[:\-]\s*(.*)$/i
  ]);
  if (!authority) {
    if (country === 'United Kingdom' && /\bDVLA\b/i.test(text)) authority = 'DVLA';
    else if (country === 'United Arab Emirates' && /\bRTA\b|ROADS\s+AND\s+TRANSPORT/i.test(text)) {
      authority = 'Roads and Transport Authority (RTA)';
    } else if (country === 'United States' && /\bDMV\b/i.test(text)) {
      authority = 'DMV';
    }
  }
  pushField(fields, 'registeringAuthority', 'Registering Authority', authority);

  return fields;
}

function parsePermit(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const allowMmDd = country === 'United States';
  const permitNo = findPermitNumber(lines, text);
  pushField(fields, 'permitNumber', 'Permit Number', permitNo, true);

  let permitType = matchLabeledLine(lines, [
    /(?:Permit\s*Type|Type\s*of\s*Permit|Nature\s*of\s*Permit|Licen[cs]e\s*Type)\s*[:\-]?\s*(.*)$/i
  ]);
  if (!permitType) {
    const ptMatch = text.match(
      /\b(All\s+India\s+Tourist\s+Permit|National\s+Permit|Contract\s+Carriage(?:\s+Permit)?|Goods\s+Carriage(?:\s+Permit)?|Stage\s+Carriage(?:\s+Permit)?|Auto\s+Rickshaw\s+Permit|Temporary\s+Permit|Tourist\s+Permit|State\s+Permit|Motor\s+Carrier\s+Permit|Operating\s+Permit|Operator\s+Licence)\b/i
    );
    if (ptMatch) permitType = ptMatch[1];
  }
  pushField(fields, 'permitType', 'Permit Type', permitType);

  const holderName = matchLabeledLine(lines, [
    /(?:Permit\s*Holder|Holder\s*Name|Name\s*of\s*Permit\s*Holder|Operator\s*Name|Owner\s*Name|Name)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'holderName', 'Holder Name', holderName);

  const vehicleNo = findVehicleRegistrationNumber(lines, text, country, true);
  pushField(fields, 'vehicleNumber', 'Vehicle Number', vehicleNo, true);

  const validFrom = extractLabeledDate(
    lines,
    [/(?:Valid\s*From|From\s*Date|Effective\s*Date|Issue\s*Date|Date\s*of\s*Issue)\s*[:\-]?\s*(.*)$/i],
    allowMmDd
  );
  pushField(fields, 'validFrom', 'Valid From', validFrom);

  const validUpto = extractLabeledDate(
    lines,
    [/(?:Valid\s*(?:Upto|Till)|Expiry\s*Date|Expiration\s*Date|Date\s*of\s*Expiry)\s*[:\-]?\s*(.*)$/i],
    allowMmDd
  );
  pushField(fields, 'validUpto', 'Valid Upto', validUpto);

  const routeArea = matchLabeledLine(lines, [
    /(?:Route\s*\/\s*Area|Area\s*of\s*Operation|Operating\s*Area|Valid\s*For|Route|Area)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'routeArea', 'Route / Area', routeArea);

  let authority = matchLabeledLine(lines, [
    /(?:Issuing\s*Authority|Transport\s*Authority|Licensing\s*Authority)\s*[:\-]\s*(.*)$/i
  ]);
  if (!authority) {
    const authHeader = lines.find((l) =>
      /(?:REGIONAL\s+TRANSPORT\s+AUTHORITY|STATE\s+TRANSPORT\s+AUTHORITY|DVSA|TRAFFIC\s+COMMISSIONER|\bDMV\b)/i.test(l)
    );
    if (authHeader) authority = authHeader;
  }
  pushField(fields, 'issuingAuthority', 'Issuing Authority', authority);

  return fields;
}

function parseFitnessCertificate(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const allowMmDd = country === 'United States';

  const refRaw = matchLabeledLine(lines, [
    /(?:Certificate\s*(?:No\.?|Number)|Fitness\s*(?:Certificate\s*)?No\.?|MOT\s*Test\s*(?:No\.?|Number)|Test\s*(?:No\.?|Number)|Inspection\s*(?:No\.?|Number)|FC\s*No\.?|Reference\s*(?:No\.?|Number))\s*[:\-#]?\s*(.*)$/i
  ]);
  const refMatch = refRaw?.toUpperCase().match(/\b([A-Z0-9](?:[A-Z0-9\/\-]|\s+(?=\d)){3,35})\b/);
  pushField(fields, 'referenceNumber', 'Certificate Number', refMatch ? refMatch[1] : null, true);

  const vehicleNo = findVehicleRegistrationNumber(lines, text, country, true);
  pushField(fields, 'vehicleNumber', 'Vehicle Number', vehicleNo, true);

  const holderName = matchLabeledLine(lines, [
    /(?:Owner\s*Name|Registered\s*Owner|Holder\s*Name|Name\s*of\s*Owner|Name)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'holderName', 'Owner / Holder Name', holderName);

  const vehicleClass = matchLabeledLine(lines, [
    /(?:Vehicle\s*Class|Class\s*of\s*Vehicle|Vehicle\s*Category|Vehicle\s*Type|Body\s*Type)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'vehicleClass', 'Vehicle Class', vehicleClass);

  const validFrom = extractLabeledDate(
    lines,
    [
      /(?:Inspection\s*Date|Date\s*of\s*Inspection|Date\s*of\s*Test|Test\s*Date|Tested\s*On|Issue\s*Date|Date\s*of\s*Issue|Valid\s*From)\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'validFrom', 'Inspection / Issue Date', validFrom);

  const validUpto = extractLabeledDate(
    lines,
    [
      /(?:Next\s*Inspection(?:\s*Date)?|Fitness\s*(?:Valid\s*)?(?:Upto|Till)|Expiry\s*Date|Expiration\s*Date|^(?!.*(?:Insurance|Tax|Permit)\s+Valid)Valid\s*(?:Upto|Till|To))\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'validUpto', 'Next Inspection / Valid Upto', validUpto);

  let authority = matchLabeledLine(lines, [
    /(?:Inspecting\s*Authority|Testing\s*Station|Automated\s*Testing\s*Station|Test\s*Centre|Issuing\s*Authority|\bATS\b)\s*[:\-]\s*(.*)$/i
  ]);
  if (!authority) {
    if (country === 'United Kingdom' && /\bDVSA\b/i.test(text)) authority = 'DVSA';
    else if (country === 'United Arab Emirates') {
      const uaeAuth = text.match(/\b(TASJEEL|ADNOC|SHAMIL|RTA)\b/i);
      if (uaeAuth) authority = uaeAuth[1].toUpperCase();
    } else {
      const atsLine = lines.find((l) => /AUTOMATED\s+TESTING\s+STATION/i.test(l));
      if (atsLine) authority = atsLine;
    }
  }
  pushField(fields, 'inspectingAuthority', 'Inspecting Authority', authority);

  let status = matchLabeledLine(lines, [
    /(?:Fitness\s*Status|Inspection\s*Result|Test\s*Result|Result|Status)\s*[:\-]?\s*(.*)$/i
  ]);
  if (!status) {
    const statusMatch = text.toUpperCase().match(/\b(PASSED\s+INSPECTION|PASS(?:ED)?|FIT|UNFIT|FAIL(?:ED)?)\b/);
    if (statusMatch) status = statusMatch[1];
  }
  pushField(fields, 'fitnessStatus', 'Fitness Status', status, true);

  return fields;
}

function parseInsurance(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const allowMmDd = country === 'United States';

  const refRaw = matchLabeledLine(lines, [
    /(?:Policy\s*(?:No\.?|Number)|Certificate\s*(?:No\.?|Number)|Cover\s*Note\s*(?:No\.?|Number)|Reference\s*(?:No\.?|Number))\s*[:\-#]?\s*(.*)$/i
  ]);
  const refMatch = refRaw?.toUpperCase().match(/\b([A-Z0-9][A-Z0-9\/\-]{3,35})\b/);
  pushField(fields, 'referenceNumber', 'Policy Number', refMatch ? refMatch[1] : null, true);

  const insurer = matchLabeledLine(lines, [
    /(?:Insurer\s*Name|Insurer|Insurance\s*Company|Company\s*Name|Underwriter|Issued\s*By)\s*[:\-]\s*(.*)$/i
  ]);
  pushField(fields, 'insurer', 'Insurer', insurer);

  let policyType = matchLabeledLine(lines, [
    /(?:Coverage\s*Type|Policy\s*Type|Type\s*of\s*Policy|Cover\s*Type|Plan)\s*[:\-]?\s*(.*)$/i
  ]);
  if (!policyType) {
    const ptMatch = text.match(
      /\b(Comprehensive|Package\s+Policy|Third\s+Party(?:\s+Liability)?|Own\s+Damage|Liability\s+Only|Act\s+Only)\b/i
    );
    if (ptMatch) policyType = ptMatch[1];
  }
  pushField(fields, 'policyType', 'Coverage Type', policyType);

  const holderName = matchLabeledLine(lines, [
    /(?:Insured\s*Name|Name\s*of\s*Insured|Named\s*Insured|Policy\s*Holder|Policyholder|Owner\s*Name|Holder\s*Name|Insured)\s*[:\-]\s*(.*)$/i
  ]);
  pushField(fields, 'holderName', 'Insured Name', holderName);

  const vehicleNo = findVehicleRegistrationNumber(lines, text, country, true);
  pushField(fields, 'vehicleNumber', 'Vehicle Number', vehicleNo, true);

  const chassisRaw = matchLabeledLine(lines, [
    /(?:Chassis\s*(?:No\.?|Number)|VIN\s*\/\s*Chassis|Vehicle\s*Identification\s*Number|\bVIN\b)\s*[:\-]?\s*(.*)$/i
  ]);
  const chassisMatch = chassisRaw?.toUpperCase().match(/\b([A-Z0-9]{8,25})\b/);
  pushField(fields, 'chassisNumber', 'Chassis / VIN', chassisMatch ? chassisMatch[1] : null, true);

  const validFrom = extractLabeledDate(
    lines,
    [
      /(?:Policy\s*Start(?:\s*Date)?|Effective\s*Date|Start\s*Date|Period\s*(?:of\s*Insurance\s*)?From|Inception\s*Date|Valid\s*From|Issue\s*Date)\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'validFrom', 'Policy Start Date', validFrom);

  const validUpto = extractLabeledDate(
    lines,
    [
      /(?:Policy\s*Expiry(?:\s*Date)?|Expiry\s*Date|Expiration\s*Date|Period\s*To|^(?!.*(?:Fitness|Tax|Permit)\s+Valid)Valid\s*(?:Upto|Till|To))\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'validUpto', 'Policy Expiry Date', validUpto);

  return fields;
}

function parseRoadTax(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const allowMmDd = country === 'United States';

  const refRaw = matchLabeledLine(lines, [
    /(?:Tax\s*Receipt\s*(?:No\.?|Number)|Receipt\s*(?:No\.?|Number)|Challan\s*(?:No\.?|Number)|Reference\s*(?:No\.?|Number)|Transaction\s*(?:No\.?|ID))\s*[:\-#]?\s*(.*)$/i
  ]);
  const refMatch = refRaw?.toUpperCase().match(/\b([A-Z0-9][A-Z0-9\/\-]{3,35})\b/);
  pushField(fields, 'referenceNumber', 'Receipt Number', refMatch ? refMatch[1] : null, true);

  const vehicleNo = findVehicleRegistrationNumber(lines, text, country, true);
  pushField(fields, 'vehicleNumber', 'Vehicle Number', vehicleNo, true);

  const holderName = matchLabeledLine(lines, [
    /(?:Owner\s*Name|Registered\s*Owner|Holder\s*Name|Taxpayer\s*Name|Name)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'holderName', 'Owner Name', holderName);

  let taxMode = matchLabeledLine(lines, [
    /(?:Tax\s*Mode|Tax\s*Period|Period\s*Type|Tax\s*Type)\s*[:\-]?\s*(.*)$/i
  ]);
  if (!taxMode) {
    const modeMatch = text
      .toUpperCase()
      .match(/\b(QUARTERLY\s+TAX|ANNUAL\s+TAX|YEARLY\s+TAX|MONTHLY\s+TAX|LIFE\s*TIME\s+TAX|LIFETIME\s+TAX|ONE\s+TIME\s+TAX|12\s+MONTHS|6\s+MONTHS)\b/);
    if (modeMatch) taxMode = modeMatch[1];
  }
  pushField(fields, 'taxMode', 'Tax Mode / Period', taxMode, true);

  const validFrom = extractLabeledDate(
    lines,
    [/(?:Tax\s*From|Valid\s*From|Period\s*From|From\s*Date|Receipt\s*Date|Issue\s*Date)\s*[:\-]?\s*(.*)$/i],
    allowMmDd
  );
  pushField(fields, 'validFrom', 'Tax From', validFrom);

  const validUpto = extractLabeledDate(
    lines,
    [
      /(?:Tax\s*Valid\s*(?:Upto|Till)|Tax\s*(?:Upto|Till|To)|Period\s*To|^(?!.*(?:Insurance|Fitness|Permit)\s+Valid)(?:Valid\s*(?:Upto|Till|To)|Expiry\s*Date|Expiration\s*Date))\s*[:\-]?\s*(.*)$/i
    ],
    allowMmDd
  );
  pushField(fields, 'validUpto', 'Tax Valid Upto', validUpto);

  let authority = matchLabeledLine(lines, [
    /(?:Issuing\s*Authority|Transport\s*Department|Treasury|\bRTO\b)\s*[:\-]\s*(.*)$/i
  ]);
  if (!authority) {
    if (country === 'United Kingdom' && /\bDVLA\b/i.test(text)) authority = 'DVLA';
    else if (country === 'United Arab Emirates' && /\bRTA\b/i.test(text)) authority = 'RTA';
    else if (/\bVAHAN\b/i.test(text)) authority = 'VAHAN';
  }
  pushField(fields, 'issuingAuthority', 'Issuing Authority', authority);

  return fields;
}

function parseAadhaarCard(lines: string[], text: string): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];

  const vidMatch =
    text.match(/(?:VID|Virtual\s*ID)\s*[:\-]?\s*(\d{4}\s+\d{4}\s+\d{4}\s+\d{4})/i) ??
    text.match(/\b(\d{4}\s+\d{4}\s+\d{4}\s+\d{4})\b/);

  const aadhaarMatch = text.match(
    /(?<!\d\s)\b((?:\d{4}|[X*]{4})\s+(?:\d{4}|[X*]{4})\s+\d{4})\b(?!\s+\d{4})/
  );
  if (aadhaarMatch) {
    fields.push({
      key: 'aadhaarNumber',
      label: 'Aadhaar Number',
      value: aadhaarMatch[1].replace(/\s+/g, ' ').toUpperCase()
    });
  }

  if (vidMatch) {
    fields.push({
      key: 'vidNumber',
      label: 'Virtual ID (VID)',
      value: vidMatch[1].replace(/\s+/g, ' ').trim()
    });
  }

  const enrolmentMatch = text.match(/\b(\d{4}\/\d{5}\/\d{5})\b/);
  if (enrolmentMatch) {
    fields.push({ key: 'enrolmentNumber', label: 'Enrolment No.', value: enrolmentMatch[1] });
  }

  let extractedName = matchLabeledLine(lines, [/^(?:Name|Holder\s*Name)\s*[:\-]\s*(.*)$/i]);

  const careOfMatch = text.match(/\b((?:S\/O|D\/O|W\/O|C\/O)\s*[:.]?\s*[A-Za-z][A-Za-z\s.]{2,45})/i);
  if (careOfMatch) {
    const careOfVal = careOfMatch[1].replace(/\s+/g, ' ').trim();
    fields.push({ key: 'careOf', label: 'Care Of', value: careOfVal });

    if (!extractedName) {
      const careOfIdx = lines.findIndex((l) => l.includes(careOfMatch[1].slice(0, 12)));
      if (careOfIdx > 0) {
        const candidateName = lines[careOfIdx - 1].replace(/^[^A-Za-z]+/, '').trim();
        if (
          /^[A-Za-z][A-Za-z\s.]{2,50}$/.test(candidateName) &&
          !/GOVERNMENT|INDIA|ENROLMENT|UNIQUE|AADHAAR|TO$/i.test(candidateName)
        ) {
          extractedName = candidateName;
        }
      }
    }
  }

  const dobMatch = text.match(
    /(?:DOB|D0B|Date\s*of\s*Birth|Year\s*of\s*Birth|YOB)\s*[:.]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4}|(?:19|20)\d{2})/i
  );

  // Fallback name extraction from line before DOB/YOB (common on front of PVC Aadhaar)
  if (!extractedName && dobMatch) {
    const dobIdx = lines.findIndex((l) =>
      /(?:DOB|D0B|Date\s*of\s*Birth|Year\s*of\s*Birth|YOB)/i.test(l)
    );
    if (dobIdx > 0) {
      for (let i = dobIdx - 1; i >= Math.max(0, dobIdx - 2); i -= 1) {
        const candidateName = lines[i].replace(/^[^A-Za-z]+/, '').trim();
        if (
          /^[A-Za-z][A-Za-z\s.]{2,50}$/.test(candidateName) &&
          !/GOVERNMENT|INDIA|ENROLMENT|UNIQUE|IDENTIFICATION|AADHAAR|TO$/i.test(candidateName)
        ) {
          extractedName = candidateName;
          break;
        }
      }
    }
  }

  if (extractedName) {
    fields.push({ key: 'name', label: 'Holder Name', value: extractedName });
  }

  if (dobMatch) {
    fields.push({ key: 'dob', label: 'Date / Year of Birth', value: dobMatch[1] });
  }

  const genderMatch = text.match(/(?:पुरुष\s*\/\s*|महिला\s*\/\s*)?\b(MALE|FEMALE|TRANSGENDER)\b/i);
  if (genderMatch) {
    fields.push({ key: 'gender', label: 'Gender', value: genderMatch[1].toUpperCase() });
  }

  // Strip Aadhaar/VID/Enrolment/Mobile numbers before scanning for 6-digit PIN code
  const strippedForPin = text
    .replace(/\b(?:\d{4}|[X*]{4})\s+(?:\d{4}|[X*]{4})\s+\d{4}(?:\s+\d{4})?\b/g, ' ')
    .replace(/\b\d{4}\/\d{5}\/\d{5}\b/g, ' ')
    .replace(/\b[6-9]\d{9}\b/g, ' ');
  const pinMatch = strippedForPin.match(/\b([1-9]\d{5})\b/);
  if (pinMatch) {
    fields.push({ key: 'pinCode', label: 'PIN Code', value: pinMatch[1] });
  }

  const labeledMobile = matchLabeledLine(lines, [/(?:Mobile(?:\s*No\.?)?|Phone)\s*[:\-]?\s*(.*)$/i]);
  const mobileMatch =
    labeledMobile?.match(/\b([6-9]\d{9})\b/) ?? text.match(/\b([6-9]\d{9})\b/);
  if (mobileMatch) {
    fields.push({ key: 'mobile', label: 'Mobile', value: mobileMatch[1] });
  }

  const issueDate = extractLabeledDate(lines, [
    /(?:Issue\s*Date|Date\s*of\s*Issue|Download\s*Date|Generated\s*On)\s*[:\-]?\s*(.*)$/i
  ]);
  if (issueDate) {
    fields.push({ key: 'issueDate', label: 'Issue / Download Date', value: issueDate });
  }

  return fields;
}

function parseGenericDocument(
  lines: string[],
  text: string,
  country: CountryContext
): OcrExtractedField[] {
  const fields: OcrExtractedField[] = [];
  const allowMmDd = country === 'United States';

  const refRaw = matchLabeledLine(lines, [
    /(?:Policy\s*(?:No\.?|Number)|Certificate\s*(?:No\.?|Number)|Tax\s*Receipt\s*(?:No\.?|Number)|Receipt\s*(?:No\.?|Number)|Challan\s*(?:No\.?|Number)|Reference\s*(?:No\.?|Number)|Document\s*(?:No\.?|Number)|Application\s*(?:No\.?|Number)|Cover\s*Note\s*No\.?)\s*[:\-]?\s*(.*)$/i
  ]);
  const refMatch = refRaw?.toUpperCase().match(/\b([A-Z0-9][A-Z0-9\/\-]{3,35})\b/);
  pushField(fields, 'referenceNumber', 'Document / Reference Number', refMatch ? refMatch[1] : null, true);

  const vehicleNo = findVehicleRegistrationNumber(lines, text, country, true);
  pushField(fields, 'vehicleNumber', 'Vehicle Number', vehicleNo, true);

  const holderName = matchLabeledLine(lines, [
    /(?:Insured\s*Name|Name\s*of\s*Insured|Owner\s*Name|Holder\s*Name|Name)\s*[:\-]?\s*(.*)$/i
  ]);
  pushField(fields, 'holderName', 'Holder / Owner Name', holderName);

  const validFrom = extractLabeledDate(
    lines,
    [/(?:Valid\s*From|Policy\s*Start(?:\s*Date)?|Period\s*(?:of\s*Insurance\s*)?From|Issue\s*Date|From)\s*[:\-]?\s*(.*)$/i],
    allowMmDd
  );
  pushField(fields, 'validFrom', 'Valid From', validFrom);

  const validUpto = extractLabeledDate(
    lines,
    [/(?:Valid\s*(?:Upto|Till)|Next\s*Inspection(?:\s*Date)?|Fitness\s*Upto|Tax\s*Valid\s*Upto|Expiry\s*Date|Period\s*To|Valid\s*To)\s*[:\-]?\s*(.*)$/i],
    allowMmDd
  );
  pushField(fields, 'validUpto', 'Valid Upto / Expiry', validUpto);

  const seenValues = new Set(fields.map((f) => f.value.toLowerCase()));
  const seenLabels = new Set(fields.map((f) => f.label.toLowerCase()));
  let extraIndex = 1;

  for (const line of lines) {
    if (fields.length >= 12) break;
    const kv = line.match(/^([A-Za-z][A-Za-z0-9\s\/().'-]{1,28})\s*:\s*(.+)$/);
    if (!kv) continue;
    const rawLabel = cleanFieldValue(kv[1]);
    const rawValue = cleanFieldValue(kv[2]);
    if (!rawLabel || !rawValue || rawValue.length > 100) continue;
    if (seenLabels.has(rawLabel.toLowerCase()) || seenValues.has(rawValue.toLowerCase())) continue;
    if (
      /^(?:policy\s*no|certificate\s*no|receipt\s*no|vehicle\s*no|regn?\s*no|insured\s*name|owner\s*name|holder\s*name|name|valid\s*from|valid\s*upto|valid\s*till|expiry\s*date)$/i.test(
        rawLabel
      )
    ) {
      continue;
    }
    seenLabels.add(rawLabel.toLowerCase());
    seenValues.add(rawValue.toLowerCase());
    pushField(fields, `extra_${extraIndex}`, rawLabel, rawValue);
    extraIndex += 1;
  }

  return fields;
}

function computeRegionInfo(
  documentType: OcrDocumentType,
  country: CountryContext,
  text: string,
  fields: OcrExtractedField[]
): OcrDocumentMetadata {
  const upper = text.toUpperCase();
  const fieldByKey = (key: string): string | undefined =>
    fields.find((f) => f.key === key)?.value;

  const inferIndianRegion = (): string | undefined => {
    const stateVal = fieldByKey('state');
    if (stateVal) return stateVal;
    const plate = fieldByKey('registrationNumber') ?? fieldByKey('vehicleNumber') ?? '';
    if (/^\d{2}\s?BH\b/.test(plate)) return 'Bharat Series (BH)';
    const code = plate.slice(0, 2);
    if (STATE_NAME_MAP[code]) return STATE_NAME_MAP[code];
    return detectIndianStateFromText(text) ?? undefined;
  };

  if (documentType === 'Other Document') {
    const hasExplicitCountry =
      country !== 'India' ||
      /INDIA|RTO|SARATHI|VAHAN|UIDAI|AADHAAR/i.test(upper);
    return {
      country: hasExplicitCountry ? country : 'Unknown',
      formatVariant: fields.length > 0 ? 'Generic Structured Document' : 'Unstructured / Generic'
    };
  }

  if (documentType === 'Driving Licence') {
    if (country === 'International') {
      const conv = upper.match(/\b(1949|1968)\b/)?.[1];
      return {
        country: 'International',
        region: fieldByKey('state'),
        era: conv ? `${conv} Convention` : 'IDP',
        formatVariant: 'International Driving Permit (IDP)'
      };
    }
    if (country === 'United States') {
      return {
        country,
        region: fieldByKey('state') ?? 'United States',
        era: 'State DMV Format',
        formatVariant: 'United States — Driver License'
      };
    }
    if (country === 'United Kingdom') {
      return {
        country,
        region: 'United Kingdom (DVLA)',
        era: 'UK Photocard (DVLA)',
        formatVariant: 'United Kingdom — DVLA Photocard DL'
      };
    }
    if (country === 'United Arab Emirates') {
      return {
        country,
        region: fieldByKey('state') ?? 'United Arab Emirates',
        era: 'UAE RTA Format',
        formatVariant: 'United Arab Emirates — RTA Driving License'
      };
    }
    if (country === 'Canada') {
      return {
        country,
        region: fieldByKey('state') ?? 'Canada',
        era: 'Provincial DL',
        formatVariant: 'Canada — Driver Licence'
      };
    }
    const dlNo = fieldByKey('dlNumber') ?? '';
    const isLegacySlashOrBooklet =
      /^P\/DL\//.test(dlNo) ||
      /[\/\-][A-Z]{1,2}[\/\-](?:19|20)\d{2}/.test(dlNo) ||
      /[\/\-]\d{2}[\/\-]\d{4,8}$/.test(dlNo) ||
      /FIRST\s+ISSUE|L\.A\./i.test(upper);
    return {
      country: 'India',
      region: inferIndianRegion(),
      era: isLegacySlashOrBooklet ? 'Legacy (Pre-2009 / Slash Format)' : 'Modern (Sarathi / Smart Card)',
      formatVariant: isLegacySlashOrBooklet
        ? 'India — Legacy Slash / Booklet DL'
        : 'India — Modern Sarathi DL'
    };
  }

  if (documentType === 'Registration Certificate (RC)') {
    if (country === 'United Kingdom') {
      return {
        country,
        region: 'United Kingdom (DVLA)',
        era: 'UK V5C',
        formatVariant: 'United Kingdom — V5C Registration Certificate'
      };
    }
    if (country === 'United States' || country === 'Canada') {
      return {
        country,
        region: detectUsStateFromText(text) ?? country,
        era: /TITLE/.test(upper) ? 'Certificate of Title' : 'Vehicle Registration',
        formatVariant: `${country} — Vehicle Registration / Title`
      };
    }
    if (country === 'United Arab Emirates') {
      return {
        country,
        region: detectUaeEmirate(text) ?? 'United Arab Emirates',
        era: 'UAE Mulkiya',
        formatVariant: 'United Arab Emirates — Mulkiya'
      };
    }
    const regNo = fieldByKey('registrationNumber') ?? '';
    const isBh = /^\d{2}\s?BH\b/.test(regNo);
    const isLegacyPre1989 =
      /^[A-Z]{3}[-\s]?\d{1,4}$/.test(regNo) || (/\bFORM\s*23\b/.test(upper) && !/\bFORM\s*23A\b/.test(upper));
    return {
      country: 'India',
      region: inferIndianRegion(),
      era: isBh
        ? 'Bharat Series (2021+)'
        : isLegacyPre1989
          ? 'Legacy (Form 23 / Pre-1989)'
          : 'Modern (Vahan 4.0 / Form 23A)',
      formatVariant: isBh
        ? 'India — Bharat Series (BH) RC'
        : isLegacyPre1989
          ? 'India — Legacy Pre-1989 RC'
          : 'India — Modern Vahan RC'
    };
  }

  if (documentType === 'Permit') {
    if (country === 'United States' || country === 'Canada') {
      return {
        country,
        region: detectUsStateFromText(text) ?? country,
        era: 'Commercial Carrier Permit',
        formatVariant: `${country} — Motor Carrier Permit`
      };
    }
    if (country === 'United Kingdom') {
      return {
        country,
        region: 'United Kingdom',
        era: 'Operator Licence',
        formatVariant: 'United Kingdom — Operator Licence'
      };
    }
    const permitType = fieldByKey('permitType') ?? '';
    const isNational = /NATIONAL|ALL\s+INDIA/i.test(permitType);
    return {
      country: country === 'International' ? 'International' : 'India',
      region: inferIndianRegion(),
      era: isNational ? 'National / All-India Permit' : 'State / Regional Permit',
      formatVariant: isNational
        ? 'India — National / Tourist Permit'
        : 'India — Commercial / Transport Permit'
    };
  }

  if (documentType === 'Aadhaar Card') {
    const hasVid = Boolean(fieldByKey('vidNumber'));
    const isMasked = /^X|\*/i.test(fieldByKey('aadhaarNumber') ?? '');
    const isFrontPvc = !fieldByKey('careOf') && Boolean(fieldByKey('name'));
    const era = hasVid
      ? 'e-Aadhaar / VID'
      : isMasked
        ? 'Masked Aadhaar'
        : isFrontPvc
          ? 'PVC / Smart Card'
          : 'Standard UIDAI Letter / Card';
    return {
      country: 'India',
      region: 'India (UIDAI)',
      era,
      formatVariant: hasVid
        ? 'India — e-Aadhaar'
        : isMasked
          ? 'India — Masked Aadhaar'
          : 'India — UIDAI Aadhaar Card'
    };
  }

  if (documentType === 'PAN Card') {
    if (/\b(?:TIN|EIN|UTR|TAX\s+IDENTIFICATION)\b/i.test(upper) && !/\bPAN\b|PERMANENT\s+ACCOUNT/i.test(upper)) {
      return {
        country: country === 'India' ? 'International' : country,
        era: 'Tax ID',
        formatVariant: 'International — Tax Identification'
      };
    }
    const isEPan = /\bE-?PAN\b/i.test(upper) || /^NAME\s*:/im.test(text);
    return {
      country: 'India',
      region: 'India (Income Tax Dept)',
      era: isEPan ? 'Modern e-PAN / QR' : 'Classic NSDL / UTIITSL',
      formatVariant: isEPan ? 'India — e-PAN' : 'India — Classic NSDL / UTIITSL PAN'
    };
  }

  if (documentType === 'Fitness Certificate') {
    if (country === 'United Kingdom') {
      return {
        country,
        region: 'United Kingdom (DVSA)',
        era: 'MOT Test',
        formatVariant: 'United Kingdom — MOT Test Certificate'
      };
    }
    if (country === 'United Arab Emirates') {
      return {
        country,
        region: detectUaeEmirate(text) ?? 'United Arab Emirates',
        era: 'Vehicle Testing Certificate',
        formatVariant: 'United Arab Emirates — Vehicle Inspection'
      };
    }
    if (country === 'United States' || country === 'Canada') {
      return {
        country,
        region: detectUsStateFromText(text) ?? country,
        era: 'Safety / Emissions Inspection',
        formatVariant: `${country} — Safety / Emissions Inspection`
      };
    }
    const isAts = /\bFORM\s*38A\b|AUTOMATED\s+TESTING/i.test(upper);
    return {
      country: 'India',
      region: inferIndianRegion(),
      era: isAts ? 'Form 38A (ATS)' : 'Form 38 (RTO)',
      formatVariant: isAts
        ? 'India — Form 38A (ATS) Fitness Certificate'
        : 'India — Form 38 Fitness Certificate'
    };
  }

  if (documentType === 'Insurance') {
    if (country === 'United States' || country === 'Canada') {
      return {
        country,
        region: detectUsStateFromText(text) ?? country,
        era: 'Insurance ID Card',
        formatVariant: `${country} — Insurance ID Card`
      };
    }
    if (country === 'United Kingdom') {
      return {
        country,
        region: 'United Kingdom',
        era: 'Motor Insurance',
        formatVariant: 'United Kingdom — Motor Insurance Certificate'
      };
    }
    if (country === 'United Arab Emirates') {
      return {
        country,
        region: detectUaeEmirate(text) ?? 'United Arab Emirates',
        era: 'Motor Insurance',
        formatVariant: 'United Arab Emirates — Motor Insurance'
      };
    }
    return {
      country: 'India',
      region: inferIndianRegion(),
      era: 'Motor Insurance Policy',
      formatVariant: 'India — Motor Insurance Certificate'
    };
  }

  // Road Tax
  if (country === 'United Kingdom') {
    return {
      country,
      region: 'United Kingdom (DVLA)',
      era: 'Vehicle Excise Duty (VED)',
      formatVariant: 'United Kingdom — Vehicle Excise Duty'
    };
  }
  if (country === 'United Arab Emirates') {
    return {
      country,
      region: detectUaeEmirate(text) ?? 'United Arab Emirates',
      era: 'RTA Road Toll / Tax',
      formatVariant: 'United Arab Emirates — Road Tax Receipt'
    };
  }
  const isVahan = /\bVAHAN\b/i.test(upper);
  return {
    country: 'India',
    region: inferIndianRegion(),
    era: isVahan ? 'VAHAN Online Receipt' : 'State Treasury Receipt',
    formatVariant: isVahan ? 'India — VAHAN Road Tax Receipt' : 'India — State Road Tax Receipt'
  };
}

export function parseIndianDocumentOcr(
  rawText: string,
  options?: { docCategoryHint?: string; confidence?: number }
): OcrExtractionResult {
  const { text, lines } = normalizeOcrText(rawText);
  const country = detectCountryContext(text, options?.docCategoryHint);
  const documentType = classifyDocumentType(text, lines, country, options?.docCategoryHint);

  let fields: OcrExtractedField[] = [];
  if (text.length > 0) {
    switch (documentType) {
      case 'Driving Licence':
        fields = parseDrivingLicence(lines, text, country);
        break;
      case 'PAN Card':
        fields = parsePanCard(lines, text, country);
        break;
      case 'Aadhaar Card':
        fields = parseAadhaarCard(lines, text);
        break;
      case 'Registration Certificate (RC)':
        fields = parseRegistrationCertificate(lines, text, country);
        break;
      case 'Permit':
        fields = parsePermit(lines, text, country);
        break;
      case 'Fitness Certificate':
        fields = parseFitnessCertificate(lines, text, country);
        break;
      case 'Insurance':
        fields = parseInsurance(lines, text, country);
        break;
      case 'Road Tax':
        fields = parseRoadTax(lines, text, country);
        break;
      default:
        fields = parseGenericDocument(lines, text, country);
        break;
    }
  }

  const rawConfidence = options?.confidence;
  const confidence =
    typeof rawConfidence === 'number' && Number.isFinite(rawConfidence)
      ? Math.max(0, Math.min(100, Math.round(rawConfidence)))
      : 0;

  const regionInfo = computeRegionInfo(documentType, country, text, fields);

  return {
    documentType,
    confidence,
    fields,
    rawText: text,
    extractedAt: Date.now(),
    regionInfo
  };
}
