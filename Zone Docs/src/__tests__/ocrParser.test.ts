import { describe, it, expect } from 'vitest';
import {
  DOCUMENT_FIELD_SCHEMAS,
  getStandardFieldsForDocumentType,
  parseIndianDocumentOcr,
  type OcrDocumentType
} from '../utils/ocrParser';

function fieldMap(fields: Array<{ key: string; label: string; value: string }>): Record<string, string> {
  return fields.reduce<Record<string, string>>((acc, field) => {
    acc[field.key] = field.value;
    return acc;
  }, {});
}

describe('parseIndianDocumentOcr', () => {
  describe('Driving Licence across varied Indian state formats', () => {
    it.each([
      { state: 'Karnataka', dl: 'KA01 20190012345', expectedState: 'Karnataka (KA)' },
      { state: 'Telangana', dl: 'TS09-2020-0045678', expectedState: 'Telangana (TS)' },
      { state: 'Maharashtra', dl: 'MH1220180123456', expectedState: 'Maharashtra (MH)' },
      { state: 'Delhi', dl: 'DL-0420110149646', expectedState: 'Delhi (DL)' },
      { state: 'Tamil Nadu', dl: 'TN-01/2014/0012345', expectedState: 'Tamil Nadu (TN)' },
      { state: 'Kerala', dl: 'KL07 20160012345', expectedState: 'Kerala (KL)' },
      { state: 'Andhra Pradesh', dl: 'AP07 20150012345', expectedState: 'Andhra Pradesh (AP)' },
      { state: 'Gujarat', dl: 'GJ01 20120001234', expectedState: 'Gujarat (GJ)' },
      { state: 'Uttar Pradesh', dl: 'UP32 20170012345', expectedState: 'Uttar Pradesh (UP)' },
      { state: 'Haryana', dl: 'HR2620150012345', expectedState: 'Haryana (HR)' }
    ])('extracts $state DL format ($dl)', ({ dl, expectedState }) => {
      const sample = `
        INDIAN UNION DRIVING LICENCE
        DL No: ${dl}
        Name: RAKESH SHARMA
        S/D/W of: SURESH SHARMA
        Date of Birth: 14-08-1992
        Issue Date: 12-03-2019
        Valid Till (NT): 11-03-2039
        Valid Till (TR): 11-03-2026
        COV: MCWG, LMV-TR
        Blood Group: O+
      `;

      const result = parseIndianDocumentOcr(sample, { confidence: 88.6 });
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Driving Licence');
      expect(result.confidence).toBe(89);
      expect(map.dlNumber).toBe(dl);
      expect(map.state).toBe(expectedState);
      expect(map.holderName).toBe('RAKESH SHARMA');
      expect(map.fatherSpouseName).toBe('SURESH SHARMA');
      expect(map.dateOfBirth).toBe('14-08-1992');
      expect(map.issueDate).toBe('12-03-2019');
      expect(map.validTillNt).toBe('11-03-2039');
      expect(map.validTillTr).toBe('11-03-2026');
      expect(map.vehicleClasses).toBe('MCWG, LMV-TR');
      expect(map.bloodGroup).toBe('O+');
    });
  });

  describe('PAN Card extraction and OCR repair', () => {
    it('extracts labeled NSDL/UTIITSL PAN fields', () => {
      const sample = `
        INCOME TAX DEPARTMENT
        GOVT. OF INDIA
        Permanent Account Number Card
        ABCDE1234F
        Name: ARJUN VERMA
        Father's Name: MAHESH VERMA
        Date of Birth: 25/11/1990
      `;

      const result = parseIndianDocumentOcr(sample, { confidence: 92 });
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('PAN Card');
      expect(map.panNumber).toBe('ABCDE1234F');
      expect(map.holderName).toBe('ARJUN VERMA');
      expect(map.fatherName).toBe('MAHESH VERMA');
      expect(map.dateOfBirth).toBe('25/11/1990');
    });

    it('extracts positional unlabeled PAN lines and repairs bounded OCR confusions', () => {
      const sample = `
        INCOME TAX DEPARTMENT
        GOVT. OF INDIA
        PRIYA NAIR
        GOPAL NAIR
        04/07/1994
        Permanent Account Number
        BGLP51234K
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('PAN Card');
      expect(map.panNumber).toBe('BGLPS1234K');
      expect(map.holderName).toBe('PRIYA NAIR');
      expect(map.fatherName).toBe('GOPAL NAIR');
      expect(map.dateOfBirth).toBe('04/07/1994');
    });

    it('does not falsely repair ordinary 10-letter words into PAN numbers', () => {
      const sample = `
        INCOME TAX DEPARTMENT
        GOVERNMENT
        NAME: TEST USER
      `;

      const result = parseIndianDocumentOcr(sample, { docCategoryHint: 'PAN Card' });
      const map = fieldMap(result.fields);
      expect(map.panNumber).toBeUndefined();
    });
  });

  describe('Registration Certificate (RC) formats', () => {
    it('extracts standard state RC details', () => {
      const sample = `
        CERTIFICATE OF REGISTRATION
        FORM 23A
        Regn. No: MH-12-DE-1433
        Owner Name: VIKRAM PATIL
        Chassis No: MA3EJKD1S00123456
        Engine No: K12MN1234567
        Fuel Used: PETROL/CNG
        Vehicle Class: MOTOR CAB
        Maker / Model: MARUTI SUZUKI DZIRE TOUR
        Regn Date: 18-06-2021
        Fitness Upto: 17-06-2026
        Registering Authority: RTO PUNE
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Registration Certificate (RC)');
      expect(map.registrationNumber).toBe('MH-12-DE-1433');
      expect(map.ownerName).toBe('VIKRAM PATIL');
      expect(map.chassisNumber).toBe('MA3EJKD1S00123456');
      expect(map.engineNumber).toBe('K12MN1234567');
      expect(map.fuelType).toBe('PETROL/CNG');
      expect(map.vehicleClass).toBe('MOTOR CAB');
      expect(map.makerModel).toBe('MARUTI SUZUKI DZIRE TOUR');
      expect(map.registrationDate).toBe('18-06-2021');
      expect(map.validUpto).toBe('17-06-2026');
      expect(map.registeringAuthority).toBe('RTO PUNE');
    });

    it('extracts BH-series registration number and fields', () => {
      const sample = `
        REGISTRATION CERTIFICATE
        Reg. No: 22 BH 1234 AA
        Owner Name: ANANYA RAO
        Chassis No: MAT62712345678901
        Engine No: REVTRN987654
        Fuel: PETROL
        Registration Date: 10/01/2022
        Valid Upto: 09/01/2037
      `;

      const result = parseIndianDocumentOcr(sample, { docCategoryHint: 'Registration Certificate (RC)' });
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Registration Certificate (RC)');
      expect(map.registrationNumber).toBe('22 BH 1234 AA');
      expect(map.ownerName).toBe('ANANYA RAO');
      expect(map.fuelType).toBe('PETROL');
    });
  });

  describe('Permits across state formats', () => {
    it.each([
      {
        permitNo: 'KA/2023/CC/1234',
        permitType: 'Contract Carriage Permit',
        vehicleNo: 'KA 01 AB 4567',
        route: 'BENGALURU URBAN'
      },
      {
        permitNo: 'TS09/PC/2024/5678',
        permitType: 'Auto Rickshaw Permit',
        vehicleNo: 'TS 09 UB 4321',
        route: 'HYDERABAD METROPOLITAN'
      },
      {
        permitNo: 'MH-12-GCP-2022-901',
        permitType: 'Goods Carriage Permit',
        vehicleNo: 'MH12AB9012',
        route: 'ALL MAHARASHTRA'
      },
      {
        permitNo: 'NP/AP/2023/12345',
        permitType: 'National Permit',
        vehicleNo: 'AP 07 CD 7788',
        route: 'ALL INDIA'
      }
    ])('extracts permit format $permitNo', ({ permitNo, permitType, vehicleNo, route }) => {
      const sample = `
        REGIONAL TRANSPORT AUTHORITY
        ${permitType}
        Permit No: ${permitNo}
        Holder Name: MANOJ KUMAR
        Vehicle No: ${vehicleNo}
        Valid From: 01-04-2024
        Valid Upto: 31-03-2029
        Route / Area: ${route}
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Permit');
      expect(map.permitNumber).toBe(permitNo);
      expect(map.permitType).toBe(permitType);
      expect(map.holderName).toBe('MANOJ KUMAR');
      expect(map.vehicleNumber).toBe(vehicleNo);
      expect(map.validFrom).toBe('01-04-2024');
      expect(map.validUpto).toBe('31-03-2029');
      expect(map.routeArea).toBe(route);
    });
  });

  describe('Fitness Certificate, Insurance, Road Tax & raw fallback', () => {
    it('extracts Fitness Certificate details', () => {
      const sample = `
        FORM 38
        CERTIFICATE OF FITNESS
        Certificate No: FC/KA01/2024/8899
        Vehicle No: KA05MN4455
        Owner Name: DEEPAK GOWDA
        Issue Date: 05-05-2024
        Next Inspection Date: 04-05-2025
        Inspecting Authority: RTO KORAMANGALA
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Fitness Certificate');
      expect(map.referenceNumber).toBe('FC/KA01/2024/8899');
      expect(map.vehicleNumber).toBe('KA05MN4455');
      expect(map.holderName).toBe('DEEPAK GOWDA');
      expect(map.validFrom).toBe('05-05-2024');
      expect(map.validUpto).toBe('04-05-2025');
    });

    it('extracts Insurance policy details', () => {
      const sample = `
        CERTIFICATE OF INSURANCE
        Policy Number: POL/2024/99887766
        Insured Name: SNEHA REDDY
        Vehicle No: TS09EF1122
        Policy Start Date: 15-01-2024
        Expiry Date: 14-01-2025
        Insurer: UNITED MOTOR ASSURANCE
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Insurance');
      expect(map.referenceNumber).toBe('POL/2024/99887766');
      expect(map.holderName).toBe('SNEHA REDDY');
      expect(map.vehicleNumber).toBe('TS09EF1122');
      expect(map.validFrom).toBe('15-01-2024');
      expect(map.validUpto).toBe('14-01-2025');
    });

    it('extracts Road Tax receipt details', () => {
      const sample = `
        VAHAN MOTOR VEHICLE TAX RECEIPT
        ROAD TAX
        Receipt No: TAX2024KA001122
        Vehicle No: KA03PQ9090
        Owner Name: KARTHIK N
        Tax Valid Upto: 31-12-2025
        Tax Mode: QUARTERLY TAX
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Road Tax');
      expect(map.referenceNumber).toBe('TAX2024KA001122');
      expect(map.vehicleNumber).toBe('KA03PQ9090');
      expect(map.holderName).toBe('KARTHIK N');
      expect(map.validUpto).toBe('31-12-2025');
    });

    it('falls back cleanly to raw text when text is unstructured or sparse', () => {
      const raw = 'Blurry scan corner\nSome illegible stamp 123\nThank you';
      const result = parseIndianDocumentOcr(raw, { confidence: 140 });

      expect(result.documentType).toBe('Other Document');
      expect(result.confidence).toBe(100);
      expect(result.fields).toEqual([]);
      expect(result.rawText).toContain('Blurry scan corner');
      expect(result.rawText).toContain('Thank you');
      expect(result.regionInfo).toEqual({
        country: 'Unknown',
        formatVariant: 'Unstructured / Generic'
      });
    });
  });

  describe('Standardized document schemas and regionInfo metadata', () => {
    it('exposes standardized field schemas for all 8 categories and empty schema for Other Document', () => {
      const expectedTypes: OcrDocumentType[] = [
        'Driving Licence',
        'Registration Certificate (RC)',
        'Permit',
        'Aadhaar Card',
        'PAN Card',
        'Fitness Certificate',
        'Insurance',
        'Road Tax'
      ];

      for (const docType of expectedTypes) {
        const schema = getStandardFieldsForDocumentType(docType);
        expect(schema.length).toBeGreaterThanOrEqual(5);
        expect(DOCUMENT_FIELD_SCHEMAS[docType]).toEqual(schema);
        for (const entry of schema) {
          expect(entry.key).toBeTruthy();
          expect(entry.label).toBeTruthy();
        }
      }

      expect(getStandardFieldsForDocumentType('Other Document')).toEqual([]);
    });
  });

  describe('Historical / successor Indian state codes & legacy/international Driving Licence variants', () => {
    it.each([
      { code: 'UA', dl: 'UA07 20050012345', expectedState: 'Uttarakhand (UA)' },
      { code: 'OR', dl: 'OR02 20080012345', expectedState: 'Odisha (OR)' },
      { code: 'OD', dl: 'OD02 20180012345', expectedState: 'Odisha (OD)' },
      { code: 'TG', dl: 'TG09 20240012345', expectedState: 'Telangana (TG)' },
      { code: 'WB', dl: 'WB01 20160012345', expectedState: 'West Bengal (WB)' }
    ])('resolves Indian state code $code ($dl) and populates regionInfo', ({ dl, expectedState }) => {
      const sample = `
        INDIAN UNION DRIVING LICENCE
        DL No: ${dl}
        Name: SOURAV DAS
        Date of Birth: 10-05-1991
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Driving Licence');
      expect(map.state).toBe(expectedState);
      expect(result.regionInfo).toMatchObject({
        country: 'India',
        region: expectedState,
        era: 'Modern (Sarathi / Smart Card)',
        formatVariant: 'India — Modern Sarathi DL'
      });
    });

    it('parses legacy Indian slash/booklet DL formats with First Issue & 2-digit year', () => {
      const sample = `
        DRIVING LICENCE
        DL No: DL-04/98/012345
        Name: RAMESH CHAND
        S/D/W of: HARISH CHAND
        First Issue: 15/06/98
        Valid Till (NT): 14/06/18
        L.A.: JANAKPURI
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Driving Licence');
      expect(map.dlNumber).toBe('DL-04/98/012345');
      expect(map.state).toBe('Delhi (DL)');
      expect(map.issueDate).toBe('15/06/98');
      expect(map.validTillNt).toBe('14/06/18');
      expect(map.issuingAuthority).toBe('JANAKPURI');
      expect(result.regionInfo).toMatchObject({
        country: 'India',
        region: 'Delhi (DL)',
        era: 'Legacy (Pre-2009 / Slash Format)',
        formatVariant: 'India — Legacy Slash / Booklet DL'
      });
    });

    it.each([
      { stateName: 'GEORGIA', code: 'GA', expectedState: 'Georgia (GA)' },
      { stateName: 'TENNESSEE', code: 'TN', expectedState: 'Tennessee (TN)' },
      { stateName: 'OREGON', code: 'OR', expectedState: 'Oregon (OR)' },
      { stateName: 'ARKANSAS', code: 'AR', expectedState: 'Arkansas (AR)' },
      { stateName: 'LOUISIANA', code: 'LA', expectedState: 'Louisiana (LA)' },
      { stateName: 'MINNESOTA', code: 'MN', expectedState: 'Minnesota (MN)' }
    ])(
      'parses US Driver License for $stateName ($code) without Indian state collision',
      ({ stateName, code, expectedState }) => {
        const sample = `
          STATE OF ${stateName}
          DRIVER LICENSE
          DLN: ${code}-84729103
          FN: JORDAN
          LN: TAYLOR
          DOB: MAR 14, 1992
          ISS: 04/10/2022
          EXP: 03/14/2028
          CLASS: C
        `;

        const result = parseIndianDocumentOcr(sample);
        const map = fieldMap(result.fields);

        expect(result.documentType).toBe('Driving Licence');
        expect(map.dlNumber).toBe(`${code}-84729103`);
        expect(map.state).toBe(expectedState);
        expect(map.holderName).toBe('JORDAN TAYLOR');
        expect(map.dateOfBirth).toBe('MAR 14, 1992');
        expect(map.issueDate).toBe('04/10/2022');
        expect(map.validTillNt).toBe('03/14/2028');
        expect(result.regionInfo).toMatchObject({
          country: 'United States',
          region: expectedState,
          formatVariant: 'United States — Driver License'
        });
      }
    );

    it('parses UK DVLA 16-char Driving Licence without colliding KA/BR/CH with Indian states', () => {
      const sample = `
        UNITED KINGDOM DRIVING LICENCE
        1. KAPLAN
        2. SARAH JANE
        3. 21.09.1985
        4a. 10.04.2020
        4b. 09.04.2030
        4c. DVLA
        5. KAPLAN653123JM9AB
        9. AM, A, B
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Driving Licence');
      expect(map.dlNumber).toBe('KAPLAN653123JM9AB');
      expect(map.state).toBe('United Kingdom (DVLA)');
      expect(map.holderName).toBe('SARAH JANE KAPLAN');
      expect(map.dateOfBirth).toBe('21.09.1985');
      expect(map.issueDate).toBe('10.04.2020');
      expect(map.validTillNt).toBe('09.04.2030');
      expect(map.issuingAuthority).toBe('DVLA');
      expect(result.regionInfo).toMatchObject({
        country: 'United Kingdom',
        region: 'United Kingdom (DVLA)',
        formatVariant: 'United Kingdom — DVLA Photocard DL'
      });
    });

    it('parses UAE RTA Driving License', () => {
      const sample = `
        UNITED ARAB EMIRATES
        ROADS AND TRANSPORT AUTHORITY
        DUBAI
        DRIVING LICENSE
        License No: 9845123
        Name: TARIQ AL MANSOOR
        Date of Birth: 11/02/1988
        Issue Date: 05/03/2021
        Expiry Date: 04/03/2031
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Driving Licence');
      expect(map.dlNumber).toBe('9845123');
      expect(map.state).toBe('Dubai');
      expect(map.holderName).toBe('TARIQ AL MANSOOR');
      expect(map.issuingAuthority).toBe('Roads and Transport Authority (RTA)');
      expect(result.regionInfo).toMatchObject({
        country: 'United Arab Emirates',
        region: 'Dubai',
        formatVariant: 'United Arab Emirates — RTA Driving License'
      });
    });

    it('classifies International Driving Permit (IDP) as Driving Licence and never as Permit', () => {
      const sample = `
        INTERNATIONAL DRIVING PERMIT
        1968 CONVENTION ON ROAD TRAFFIC
        Permit No: IDP-IND-2025-00912
        Name: ARUN MENON
        Date of Birth: 08-09-1990
        Issue Date: 01-02-2025
        Valid Until: 31-01-2026
        Categories: A, B
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Driving Licence');
      expect(map.dlNumber).toBe('IDP-IND-2025-00912');
      expect(map.holderName).toBe('ARUN MENON');
      expect(map.validTillNt).toBe('31-01-2026');
      expect(result.regionInfo).toMatchObject({
        country: 'International',
        era: '1968 Convention',
        formatVariant: 'International Driving Permit (IDP)'
      });
    });
  });

  describe('Registration Certificate (RC) legacy, Bharat Series, and international equivalents', () => {
    it.each([
      { regNo: 'MYA 1234', owner: 'NARAYAN SWAMY' },
      { regNo: 'BMA 4567', owner: 'RAMESH RAO' },
      { regNo: 'KA 01 1234', owner: 'SURESH BABU' }
    ])('extracts legacy Indian RC format ($regNo)', ({ regNo, owner }) => {
      const sample = `
        CERTIFICATE OF REGISTRATION
        FORM 23
        Regn. No: ${regNo}
        Owner Name: ${owner}
        Chassis No: MA1TA2MK00123456
        Engine No: D13A998877
        Fuel: PETROL
        Registration Date: 14-05-1987
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Registration Certificate (RC)');
      expect(map.registrationNumber).toBe(regNo);
      expect(map.ownerName).toBe(owner);
      expect(result.regionInfo).toMatchObject({
        country: 'India',
        era: 'Legacy (Form 23 / Pre-1989)',
        formatVariant: 'India — Legacy Pre-1989 RC'
      });
    });

    it('extracts UK V5C Registration Certificate', () => {
      const sample = `
        UNITED KINGDOM
        V5C REGISTRATION CERTIFICATE
        DVLA
        Registration Mark: AB12 CDE
        Registered Keeper: OLIVER BENNETT
        VIN / Chassis No: WVWZZZ1KZAW123456
        Engine Number: CBZB456789
        Fuel Type: ELECTRIC
        Date of First Registration: 15/03/2023
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Registration Certificate (RC)');
      expect(map.registrationNumber).toBe('AB12 CDE');
      expect(map.ownerName).toBe('OLIVER BENNETT');
      expect(map.fuelType).toBe('ELECTRIC');
      expect(map.registeringAuthority).toBe('DVLA');
      expect(result.regionInfo).toMatchObject({
        country: 'United Kingdom',
        formatVariant: 'United Kingdom — V5C Registration Certificate'
      });
    });

    it('extracts US Certificate of Title / Vehicle Registration', () => {
      const sample = `
        STATE OF CALIFORNIA
        DEPARTMENT OF MOTOR VEHICLES (DMV)
        CERTIFICATE OF TITLE
        License Plate: 8XYZ123
        Owner Name: MAYA LIN
        VIN: 1HGCM82633A004352
        Year / Make / Model: 2022 HONDA CIVIC
        Fuel Type: HYBRID
        Issue Date: 05/20/2022
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Registration Certificate (RC)');
      expect(map.registrationNumber).toBe('8XYZ123');
      expect(map.chassisNumber).toBe('1HGCM82633A004352');
      expect(map.makerModel).toBe('2022 HONDA CIVIC');
      expect(map.registeringAuthority).toBe('DMV');
      expect(result.regionInfo).toMatchObject({
        country: 'United States',
        region: 'California (CA)',
        era: 'Certificate of Title',
        formatVariant: 'United States — Vehicle Registration / Title'
      });
    });

    it('extracts UAE Mulkiya vehicle registration', () => {
      const sample = `
        UNITED ARAB EMIRATES
        ROADS AND TRANSPORT AUTHORITY
        DUBAI
        MULKIYA
        Traffic Plate No: K 48291
        Owner Name: KHALID HASSAN
        Chassis No: JTDKN3DU1E0123456
        Expiry Date: 19/11/2026
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Registration Certificate (RC)');
      expect(map.registrationNumber).toBe('K 48291');
      expect(map.ownerName).toBe('KHALID HASSAN');
      expect(map.registeringAuthority).toBe('Roads and Transport Authority (RTA)');
      expect(result.regionInfo).toMatchObject({
        country: 'United Arab Emirates',
        region: 'Dubai',
        formatVariant: 'United Arab Emirates — Mulkiya'
      });
    });
  });

  describe('International Commercial Permits', () => {
    it('extracts US Motor Carrier Permit without misparsing permit ID as date', () => {
      const sample = `
        STATE OF CALIFORNIA
        DMV
        MOTOR CARRIER PERMIT
        MCP No: CA-2024-881234
        Operator Name: PACIFIC FREIGHT LLC
        Plate No: 9TRK402
        Effective Date: 01/01/2024
        Expiration Date: 12/31/2025
        Operating Area: CALIFORNIA INTRASTATE
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Permit');
      expect(map.permitNumber).toBe('CA-2024-881234');
      expect(map.permitType).toBe('MOTOR CARRIER PERMIT');
      expect(map.vehicleNumber).toBe('9TRK402');
      expect(map.validFrom).toBe('01/01/2024');
      expect(map.validUpto).toBe('12/31/2025');
      expect(result.regionInfo).toMatchObject({
        country: 'United States',
        region: 'California (CA)',
        formatVariant: 'United States — Motor Carrier Permit'
      });
    });
  });

  describe('Aadhaar Card & PAN Card variants', () => {
    it('extracts modern e-Aadhaar with VID, Download Date, bilingual gender, and PVC front name fallback', () => {
      const sample = `
        UNIQUE IDENTIFICATION AUTHORITY OF INDIA
        Download Date: 12/04/2024
        Rohan Kulkarni
        DOB: 19/08/1995
        पुरुष / MALE
        4567 8912 3456
        VID: 9123 4567 8901 2345
        PIN: 560001
        Mobile: 9876543210
      `;

      const result = parseIndianDocumentOcr(sample, { docCategoryHint: 'Aadhaar Card' });
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Aadhaar Card');
      expect(map.aadhaarNumber).toBe('4567 8912 3456');
      expect(map.vidNumber).toBe('9123 4567 8901 2345');
      expect(map.name).toBe('Rohan Kulkarni');
      expect(map.dob).toBe('19/08/1995');
      expect(map.gender).toBe('MALE');
      expect(map.pinCode).toBe('560001');
      expect(map.mobile).toBe('9876543210');
      expect(map.issueDate).toBe('12/04/2024');
      expect(result.regionInfo).toMatchObject({
        country: 'India',
        era: 'e-Aadhaar / VID',
        formatVariant: 'India — e-Aadhaar'
      });
    });

    it('extracts masked Aadhaar and Year of Birth (YOB)', () => {
      const sample = `
        GOVT. OF INDIA
        MERA AADHAAR
        Meera Iyer
        Year of Birth: 1989
        महिला / FEMALE
        XXXX XXXX 4321
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Aadhaar Card');
      expect(map.aadhaarNumber).toBe('XXXX XXXX 4321');
      expect(map.name).toBe('Meera Iyer');
      expect(map.dob).toBe('1989');
      expect(map.gender).toBe('FEMALE');
      expect(result.regionInfo).toMatchObject({
        country: 'India',
        era: 'Masked Aadhaar',
        formatVariant: 'India — Masked Aadhaar'
      });
    });

    it.each([
      { pan: 'ABCPE1234F', expectedCategory: 'Individual' },
      { pan: 'AAACS1234D', expectedCategory: 'Company' },
      { pan: 'AABHM5678L', expectedCategory: 'HUF' },
      { pan: 'AAFFR9012M', expectedCategory: 'Firm' },
      { pan: 'AAATT3456N', expectedCategory: 'Trust' }
    ])('derives PAN entity category $expectedCategory for $pan', ({ pan, expectedCategory }) => {
      const sample = `
        INCOME TAX DEPARTMENT
        E-PAN CARD
        ${pan}
        Name: SAMPLE ENTITY
        Date of Birth: 01/01/2000
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('PAN Card');
      expect(map.panNumber).toBe(pan);
      expect(map.panCategory).toBe(expectedCategory);
      expect(result.regionInfo).toMatchObject({
        country: 'India',
        era: 'Modern e-PAN / QR',
        formatVariant: 'India — e-PAN'
      });
    });

    it('extracts labeled international Tax ID (TIN/EIN/UTR) without breaking PAN strictness', () => {
      const sample = `
        UNITED STATES INTERNAL REVENUE
        Tax Identification Number: TIN-94-3829104
        Taxpayer Name: ACME LOGISTICS INC
      `;

      const result = parseIndianDocumentOcr(sample, { docCategoryHint: 'PAN Card' });
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('PAN Card');
      expect(map.panNumber).toBe('TIN-94-3829104');
      expect(map.panCategory).toBe('Taxpayer');
      expect(result.regionInfo).toMatchObject({
        formatVariant: 'International — Tax Identification'
      });
    });
  });

  describe('Fitness Certificate, Insurance, and Road Tax tie-breaks & international variants', () => {
    it('prioritizes Fitness Certificate (Form 38A ATS) over RC when Regn. No and Chassis No appear', () => {
      const sample = `
        FORM 38A
        FITNESS CERTIFICATE
        AUTOMATED TESTING STATION
        Certificate No: ATS/MH12/2025/00412
        Regn. No: MH12AB1234
        Chassis No: MA3EJKD1S00123456
        Engine No: K12MN1234567
        Owner Name: SACHIN JOSHI
        Vehicle Class: TRANSPORT
        Inspection Date: 10-02-2025
        Next Inspection Date: 09-02-2026
        Fitness Status: PASS
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Fitness Certificate');
      expect(map.referenceNumber).toBe('ATS/MH12/2025/00412');
      expect(map.vehicleNumber).toBe('MH12AB1234');
      expect(map.fitnessStatus).toBe('PASS');
      expect(result.regionInfo).toMatchObject({
        country: 'India',
        era: 'Form 38A (ATS)',
        formatVariant: 'India — Form 38A (ATS) Fitness Certificate'
      });
    });

    it.each([
      {
        label: 'UK MOT Test Certificate',
        sample: `
          UNITED KINGDOM
          DVSA
          MOT TEST CERTIFICATE
          MOT Test Number: 8821 4455 6677
          Registration Mark: YK21 ABC
          Date of Test: 14/05/2025
          Expiry Date: 13/05/2026
          Test Result: PASS
        `,
        expectedCountry: 'United Kingdom',
        expectedVariant: 'United Kingdom — MOT Test Certificate',
        expectedRef: '8821 4455 6677',
        expectedPlate: 'YK21 ABC'
      },
      {
        label: 'UAE Tasjeel Vehicle Inspection',
        sample: `
          UNITED ARAB EMIRATES
          DUBAI
          TASJEEL
          VEHICLE TESTING CERTIFICATE
          Certificate No: TSJ-2025-99412
          Traffic Plate No: M 11223
          Inspection Date: 03/04/2025
          Expiry Date: 02/04/2026
          Result: PASS
        `,
        expectedCountry: 'United Arab Emirates',
        expectedVariant: 'United Arab Emirates — Vehicle Inspection',
        expectedRef: 'TSJ-2025-99412',
        expectedPlate: 'M 11223'
      },
      {
        label: 'US Safety / Emissions Inspection',
        sample: `
          STATE OF TEXAS
          SAFETY AND EMISSIONS INSPECTION
          Certificate No: TX-INSP-77331
          License Plate: ABC4521
          Inspection Date: 06/12/2025
          Expiration Date: 06/30/2026
          Result: PASS
        `,
        expectedCountry: 'United States',
        expectedVariant: 'United States — Safety / Emissions Inspection',
        expectedRef: 'TX-INSP-77331',
        expectedPlate: 'ABC4521'
      }
    ])(
      'extracts international Fitness equivalent: $label',
      ({ sample, expectedCountry, expectedVariant, expectedRef, expectedPlate }) => {
        const result = parseIndianDocumentOcr(sample);
        const map = fieldMap(result.fields);

        expect(result.documentType).toBe('Fitness Certificate');
        expect(map.referenceNumber).toBe(expectedRef);
        expect(map.vehicleNumber).toBe(expectedPlate);
        expect(result.regionInfo).toMatchObject({
          country: expectedCountry,
          formatVariant: expectedVariant
        });
      }
    );

    it('prioritizes Insurance over RC when Regn. No + Chassis No appear and never emits pricing fields', () => {
      const sample = `
        CERTIFICATE OF INSURANCE
        MOTOR POLICY
        Policy No: MOT-POL-2025-554433
        Insurer: NATIONAL MOTOR ASSURANCE
        Comprehensive
        Insured Name: PRIYA SHARMA
        Regn. No: KA01MX9988
        Chassis No: MAT62712345678901
        Engine No: REVTRN987654
        Policy Start Date: 01-03-2025
        Policy Expiry Date: 28-02-2026
        Net Premium: Rs. 8500
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Insurance');
      expect(map.referenceNumber).toBe('MOT-POL-2025-554433');
      expect(map.insurer).toBe('NATIONAL MOTOR ASSURANCE');
      expect(map.policyType).toBe('Comprehensive');
      expect(map.vehicleNumber).toBe('KA01MX9988');
      expect(map.chassisNumber).toBe('MAT62712345678901');
      expect(result.fields.some((f) => /premium|price|fare|money|rupee|amount|8500/i.test(`${f.key} ${f.label} ${f.value}`))).toBe(
        false
      );
    });

    it('parses US Insurance Identification Card', () => {
      const sample = `
        INSURANCE IDENTIFICATION CARD
        STATE OF CALIFORNIA
        Policy Number: CA-AUTO-991122
        Insurer: PACIFIC SHIELD INSURANCE
        Named Insured: ALEX RIVERA
        VIN: 1FTFW1ET4DFC10312
        Effective Date: 01/15/2025
        Expiration Date: 07/15/2025
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Insurance');
      expect(map.referenceNumber).toBe('CA-AUTO-991122');
      expect(map.chassisNumber).toBe('1FTFW1ET4DFC10312');
      expect(result.regionInfo).toMatchObject({
        country: 'United States',
        region: 'California (CA)',
        formatVariant: 'United States — Insurance ID Card'
      });
    });

    it('classifies Road Tax correctly despite incidental Insurance/Fitness/RC summary lines and omits fee values', () => {
      const sample = `
        VAHAN MOTOR VEHICLE TAX RECEIPT
        ROAD TAX
        Receipt No: VAHAN-TAX-2025-7788
        Regn. No: TN09CD4567
        Chassis No: MA3EJKD1S00123456
        Engine No: K12MN1234567
        Owner Name: BALAJI S
        Tax Mode: ANNUAL TAX
        Tax From: 01-04-2025
        Tax Valid Upto: 31-03-2026
        Insurance Valid Upto: 12-09-2025
        Fitness Valid Upto: 15-11-2026
        Total Fee: Rs. 2400
      `;

      const result = parseIndianDocumentOcr(sample);
      const map = fieldMap(result.fields);

      expect(result.documentType).toBe('Road Tax');
      expect(map.referenceNumber).toBe('VAHAN-TAX-2025-7788');
      expect(map.vehicleNumber).toBe('TN09CD4567');
      expect(map.taxMode).toBe('ANNUAL TAX');
      expect(map.validFrom).toBe('01-04-2025');
      expect(map.validUpto).toBe('31-03-2026');
      expect(map.issuingAuthority).toBe('VAHAN');
      expect(result.fields.some((f) => /fee|price|fare|money|rupee|amount|2400/i.test(`${f.key} ${f.label} ${f.value}`))).toBe(
        false
      );
    });

    it('parses UK Vehicle Excise Duty (VED) and UAE Road Tax receipts', () => {
      const ukSample = `
        UNITED KINGDOM
        DVLA
        VEHICLE EXCISE DUTY
        Receipt No: VED-2025-44110
        Registration Mark: LD72 XYZ
        Tax Period: 12 MONTHS
        Tax Valid Upto: 31/08/2026
      `;
      const ukResult = parseIndianDocumentOcr(ukSample);
      expect(ukResult.documentType).toBe('Road Tax');
      expect(fieldMap(ukResult.fields).vehicleNumber).toBe('LD72 XYZ');
      expect(ukResult.regionInfo).toMatchObject({
        country: 'United Kingdom',
        formatVariant: 'United Kingdom — Vehicle Excise Duty'
      });

      const uaeSample = `
        UNITED ARAB EMIRATES
        RTA
        ABU DHABI
        ROAD TOLL TAX RECEIPT
        Receipt No: RTA-TAX-66201
        Traffic Plate No: 5 88412
        Tax Valid Upto: 30/11/2026
      `;
      const uaeResult = parseIndianDocumentOcr(uaeSample);
      expect(uaeResult.documentType).toBe('Road Tax');
      expect(fieldMap(uaeResult.fields).vehicleNumber).toBe('5 88412');
      expect(uaeResult.regionInfo).toMatchObject({
        country: 'United Arab Emirates',
        region: 'Abu Dhabi',
        formatVariant: 'United Arab Emirates — Road Tax Receipt'
      });
    });
  });
});
