import { describe, expect, it } from 'vitest';
import { parseIndianDocumentOcr } from '../utils/ocrParser';

function fieldMap(fields: Array<{ key: string; label: string; value: string }>): Record<string, string> {
  return fields.reduce<Record<string, string>>((acc, field) => {
    acc[field.key] = field.value;
    return acc;
  }, {});
}

describe('OCR Parser Adversarial Edge-Case Regressions', () => {
  it('extracts multiline Driving Licence layouts where label and value are on consecutive lines', () => {
    const sample = `
      INDIAN UNION DRIVING LICENCE
      DL No:
      KA01 20190012345
      Name:
      RAKESH SHARMA
      S/W/D:
      SURESH SHARMA
      Date of Birth:
      14-08-1992
      Issue Date:
      12-03-2019
      Validity (NT):
      11-03-2039
      Validity (TR):
      11-03-2026
    `;

    const result = parseIndianDocumentOcr(sample);
    const map = fieldMap(result.fields);

    expect(result.documentType).toBe('Driving Licence');
    expect(map.dlNumber).toBe('KA01 20190012345');
    expect(map.holderName).toBe('RAKESH SHARMA');
    expect(map.fatherSpouseName).toBe('SURESH SHARMA');
    expect(map.dateOfBirth).toBe('14-08-1992');
    expect(map.issueDate).toBe('12-03-2019');
    expect(map.validTillNt).toBe('11-03-2039');
    expect(map.validTillTr).toBe('11-03-2026');
  });

  it('extracts multiline Registration Certificate (RC) layouts and Delhi RTO category-spaced reg numbers', () => {
    const sample = `
      CERTIFICATE OF REGISTRATION
      Regn. No:
      DL 1C AA 1234
      Owner Name:
      ROHIT MEHTA
      Chassis No:
      MA3EJKD1S00123456
      Engine No:
      K12MN1234567
      Fuel Used:
      PETROL/CNG
      Valid Upto:
      17-06-2036
    `;

    const result = parseIndianDocumentOcr(sample);
    const map = fieldMap(result.fields);

    expect(result.documentType).toBe('Registration Certificate (RC)');
    expect(map.registrationNumber).toBe('DL 1C AA 1234');
    expect(map.ownerName).toBe('ROHIT MEHTA');
    expect(map.chassisNumber).toBe('MA3EJKD1S00123456');
    expect(map.engineNumber).toBe('K12MN1234567');
    expect(map.fuelType).toBe('PETROL/CNG');
    expect(map.validUpto).toBe('17-06-2036');
  });

  it('extracts Permit numbers with spaces and multiline Permit fields', () => {
    const sample = `
      REGIONAL TRANSPORT AUTHORITY
      Contract Carriage Permit
      Permit No: KA 2023 CC 1234
      Holder Name:
      MANOJ KUMAR
      Vehicle No:
      KA 01 AB 4567
      Valid From:
      01-04-2024
      Valid Upto:
      31-03-2029
      Route / Area:
      BENGALURU URBAN
    `;

    const result = parseIndianDocumentOcr(sample);
    const map = fieldMap(result.fields);

    expect(result.documentType).toBe('Permit');
    expect(map.permitNumber).toBe('KA 2023 CC 1234');
    expect(map.holderName).toBe('MANOJ KUMAR');
    expect(map.vehicleNumber).toBe('KA 01 AB 4567');
    expect(map.validFrom).toBe('01-04-2024');
    expect(map.validUpto).toBe('31-03-2029');
    expect(map.routeArea).toBe('BENGALURU URBAN');
  });

  it('extracts older state DL slash formats with intermediate series letters and repairs O/0 OCR confusions', () => {
    const slashSample = `
      INDIAN UNION DRIVING LICENCE
      DL No: TN-01/Z/2014/0012345
      Name: KARTHIK RAJAN
    `;
    const slashResult = parseIndianDocumentOcr(slashSample);
    const slashMap = fieldMap(slashResult.fields);
    expect(slashResult.documentType).toBe('Driving Licence');
    expect(slashMap.dlNumber).toBe('TN-01/Z/2014/0012345');

    const noisySample = `
      INDIAN UNION DRIVING LICENCE
      KAO1 2O190012345
      Name: ANIL KUMAR
    `;
    const noisyResult = parseIndianDocumentOcr(noisySample);
    const noisyMap = fieldMap(noisyResult.fields);
    expect(noisyResult.documentType).toBe('Driving Licence');
    expect(noisyMap.dlNumber).toBe('KA01 20190012345');
  });

  it('accepts DD/MM/YY legacy dates in labeled context while rejecting out-of-bounds 12/34/56', () => {
    const validLegacy = `
      INDIAN UNION DRIVING LICENCE
      DL No: UP-32-99-12345
      First Issue: 09/11/99
      Valid Till (NT): 08/11/19
    `;
    const validRes = parseIndianDocumentOcr(validLegacy);
    const validMap = fieldMap(validRes.fields);
    expect(validRes.documentType).toBe('Driving Licence');
    expect(validMap.issueDate).toBe('09/11/99');
    expect(validMap.validTillNt).toBe('08/11/19');

    const invalidDateSample = `
      INDIAN UNION DRIVING LICENCE
      DL No: UP32 20180012345
      Issue Date: 12/34/56
      Date of Birth: 35/15/1990
    `;
    const invalidRes = parseIndianDocumentOcr(invalidDateSample);
    const invalidMap = fieldMap(invalidRes.fields);
    expect(invalidMap.issueDate).toBeUndefined();
    expect(invalidMap.dateOfBirth).toBeUndefined();
  });

  it('parses US MMM DD, YYYY dates and avoids misparsing slash-separated permit IDs as dates', () => {
    const permitSample = `
      REGIONAL TRANSPORT AUTHORITY
      Permit No: KA/2023/CC/1234
      Contract Carriage Permit
      Valid From: 12/34/56
      Valid Upto: 31-03-2029
    `;
    const permitRes = parseIndianDocumentOcr(permitSample);
    const permitMap = fieldMap(permitRes.fields);
    expect(permitRes.documentType).toBe('Permit');
    expect(permitMap.permitNumber).toBe('KA/2023/CC/1234');
    expect(permitMap.validFrom).toBeUndefined();
    expect(permitMap.validUpto).toBe('31-03-2029');

    const usSample = `
      STATE OF OREGON
      DRIVER LICENSE
      DLN: OR-99228811
      FN: SAM
      LN: LEE
      DOB: MAR 14, 1992
      EXP: DEC 05, 2029
    `;
    const usRes = parseIndianDocumentOcr(usSample);
    const usMap = fieldMap(usRes.fields);
    expect(usRes.documentType).toBe('Driving Licence');
    expect(usMap.state).toBe('Oregon (OR)');
    expect(usMap.dateOfBirth).toBe('MAR 14, 1992');
    expect(usMap.validTillNt).toBe('DEC 05, 2029');
  });

  it('guards UK DVLA surnames like BROWN and CHARLES against Indian state code collisions', () => {
    const sample = `
      UNITED KINGDOM DRIVING LICENCE
      1. BROWN
      2. ARTHUR
      3. 12.04.1980
      4a. 01.02.2022
      4b. 31.01.2032
      4c. DVLA
      5. BROWN804129AR1CH
    `;
    const result = parseIndianDocumentOcr(sample);
    const map = fieldMap(result.fields);

    expect(result.documentType).toBe('Driving Licence');
    expect(map.dlNumber).toBe('BROWN804129AR1CH');
    expect(map.state).toBe('United Kingdom (DVLA)');
    expect(result.regionInfo?.country).toBe('United Kingdom');
  });

  it('returns empty fields and Unstructured regionInfo for Other Document sparse text', () => {
    const result = parseIndianDocumentOcr('Random illegible handwriting 42');
    expect(result.documentType).toBe('Other Document');
    expect(result.fields).toEqual([]);
    expect(result.regionInfo).toEqual({
      country: 'Unknown',
      formatVariant: 'Unstructured / Generic'
    });
  });
});
