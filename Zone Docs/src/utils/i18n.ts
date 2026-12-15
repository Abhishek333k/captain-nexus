export type SupportedLanguage = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml';

export const LANGUAGE_STORAGE_KEY = 'allydocs_lang';

export interface LanguageOption {
  code: SupportedLanguage;
  nativeLabel: string;
  englishLabel: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'en', nativeLabel: 'English', englishLabel: 'English' },
  { code: 'te', nativeLabel: 'తెలుగు', englishLabel: 'Telugu' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishLabel: 'Hindi' },
  { code: 'ta', nativeLabel: 'தமிழ்', englishLabel: 'Tamil' },
  { code: 'kn', nativeLabel: 'ಕನ್ನಡ', englishLabel: 'Kannada' },
  { code: 'ml', nativeLabel: 'മലയാളം', englishLabel: 'Malayalam' }
];

export interface CaptainTranslations {
  portalTitle: string;
  portalSubtitle: string;
  mobileLabel: string;
  mobilePlaceholder: string;
  enterRoom: string;
  enteringRoom: string;
  invalidPhone: string;
  uploadRoom: string;
  tools: string;
  signOut: string;
  attach: string;
  camera: string;
  gallery: string;
  send: string;
  sending: string;
  uploading: string;
  typeMessage: string;
  emptyThread: string;
}

export const CAPTAIN_TRANSLATIONS: Record<SupportedLanguage, CaptainTranslations> = {
  en: {
    portalTitle: 'Upload Your Documents',
    portalSubtitle: 'Enter your registered mobile number to open your upload room.',
    mobileLabel: 'Registered Mobile Number',
    mobilePlaceholder: 'Enter 10-digit mobile number',
    enterRoom: 'Open Upload Room',
    enteringRoom: 'Opening room...',
    invalidPhone: 'Please enter a valid 10-digit mobile number.',
    uploadRoom: 'Upload Room',
    tools: 'Tools',
    signOut: 'Sign Out',
    attach: 'Attach document',
    camera: 'Camera',
    gallery: 'Gallery / Files',
    send: 'Send',
    sending: 'Sending...',
    uploading: 'Uploading...',
    typeMessage: 'Type a message',
    emptyThread: 'Send a photo of your document or type a message below.'
  },
  te: {
    portalTitle: 'కెప్టెన్ డాక్యుమెంట్ అప్‌లోడ్',
    portalSubtitle: 'మీ అప్‌లోడ్ రూమ్ తెరవడానికి మీ రిజిస్టర్డ్ మొబైల్ నంబర్ నమోదు చేయండి.',
    mobileLabel: 'రిజిస్టర్డ్ మొబైల్ నంబర్',
    mobilePlaceholder: '10-అంకెల మొబైల్ నంబర్',
    enterRoom: 'అప్‌లోడ్ రూమ్ తెరవండి',
    enteringRoom: 'తెరుస్తోంది...',
    invalidPhone: 'దయచేసి సరైన 10-అంకెల మొబైల్ నంబర్ నమోదు చేయండి.',
    uploadRoom: 'అప్‌లోడ్ రూమ్',
    tools: 'టూల్స్',
    signOut: 'సైన్ అవుట్',
    attach: 'జోడించు',
    camera: 'కెమెరా',
    gallery: 'గ్యాలరీ',
    send: 'పంపండి',
    sending: 'పంపుతోంది...',
    uploading: 'అప్‌లోడ్ అవుతోంది...',
    typeMessage: 'సందేశం టైప్ చేయండి',
    emptyThread: 'మీ డాక్యుమెంట్ ఫోటో పంపండి లేదా కింద సందేశం టైప్ చేయండి.'
  },
  hi: {
    portalTitle: 'कैप्टन दस्तावेज़ अपलोड',
    portalSubtitle: 'अपना अपलोड रूम खोलने के लिए अपना पंजीकृत मोबाइल नंबर दर्ज करें।',
    mobileLabel: 'पंजीकृत मोबाइल नंबर',
    mobilePlaceholder: '10-अंकों का मोबाइल नंबर',
    enterRoom: 'अपलोड रूम खोलें',
    enteringRoom: 'खुल रहा है...',
    invalidPhone: 'कृपया एक मान्य 10-अंकों का मोबाइल नंबर दर्ज करें।',
    uploadRoom: 'अपलोड रूम',
    tools: 'टूल्स',
    signOut: 'साइन आउट',
    attach: 'अटैच',
    camera: 'कैमरा',
    gallery: 'गैलरी / फ़ाइलें',
    send: 'भेजें',
    sending: 'भेजा जा रहा है...',
    uploading: 'अपलोड हो रहा है...',
    typeMessage: 'संदेश लिखें',
    emptyThread: 'अपने दस्तावेज़ की फ़ोटो भेजें या नीचे संदेश लिखें।'
  },
  ta: {
    portalTitle: 'கேப்டன் ஆவண பதிவேற்றம்',
    portalSubtitle: 'உங்கள் பதிவேற்ற அறையைத் திறக்க பதிவுசெய்த மொபைல் எண்ணை உள்ளிடவும்.',
    mobileLabel: 'பதிவுசெய்த மொபைல் எண்',
    mobilePlaceholder: '10 இலக்க மொபைல் எண்',
    enterRoom: 'அறையைத் திறக்கவும்',
    enteringRoom: 'திறக்கிறது...',
    invalidPhone: 'சரியான 10 இலக்க மொபைல் எண்ணை உள்ளிடவும்.',
    uploadRoom: 'பதிவேற்ற அறை',
    tools: 'கருவிகள்',
    signOut: 'வெளியேறு',
    attach: 'இணை',
    camera: 'கேமரா',
    gallery: 'கேலரி / கோப்புகள்',
    send: 'அனுப்பு',
    sending: 'அனுப்புகிறது...',
    uploading: 'பதிவேற்றுகிறது...',
    typeMessage: 'செய்தி தட்டச்சு செய்க'
  , emptyThread: 'உங்கள் ஆவணப் புகைப்படத்தை அனுப்பவும் அல்லது கீழே செய்தி தட்டச்சு செய்யவும்.'
  },
  kn: {
    portalTitle: 'ಕ್ಯಾಪ್ಟನ್ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್',
    portalSubtitle: 'ನಿಮ್ಮ ಅಪ್‌ಲೋಡ್ ರೂಮ್ ತೆರೆಯಲು ನೋಂದಾಯಿತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.',
    mobileLabel: 'ನೋಂದಾಯಿತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    mobilePlaceholder: '10-ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    enterRoom: 'ಅಪ್‌ಲೋಡ್ ರೂಮ್ ತೆರೆಯಿರಿ',
    enteringRoom: 'ತೆರೆಯುತ್ತಿದೆ...',
    invalidPhone: 'ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ 10-ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.',
    uploadRoom: 'ಅಪ್‌ಲೋಡ್ ರೂಮ್',
    tools: 'ಟೂಲ್ಸ್',
    signOut: 'ಸೈನ್ ಔಟ್',
    attach: 'ಲಗತ್ತಿಸಿ',
    camera: 'ಕ್ಯಾಮೆರಾ',
    gallery: 'ಗ್ಯಾಲರಿ / ಫೈಲ್‌ಗಳು',
    send: 'ಕಳುಹಿಸಿ',
    sending: 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...',
    uploading: 'ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    typeMessage: 'ಸಂದೇಶ ಟೈಪ್ ಮಾಡಿ',
    emptyThread: 'ನಿಮ್ಮ ದಾಖಲೆಯ ಫೋಟೋ ಕಳುಹಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಸಂದೇಶ ಟೈಪ್ ಮಾಡಿ.'
  },
  ml: {
    portalTitle: 'ക്യാപ്റ്റൻ ഡോക്യുമെന്റ് അപ്‌ലോഡ്',
    portalSubtitle: 'നിങ്ങളുടെ അപ്‌ലോഡ് റൂം തുറക്കാൻ രജിസ്റ്റർ ചെയ്ത മൊബൈൽ നമ്പർ നൽകുക.',
    mobileLabel: 'രജിസ്റ്റർ ചെയ്ത മൊബൈൽ നമ്പർ',
    mobilePlaceholder: '10-അക്ക മൊബൈൽ നമ്പർ',
    enterRoom: 'അപ്‌ലോഡ് റൂം തുറക്കുക',
    enteringRoom: 'തുറക്കുന്നു...',
    invalidPhone: 'ദയവായി സാധുവായ 10-അക്ക മൊബൈൽ നമ്പർ നൽകുക.',
    uploadRoom: 'അപ്‌ലോഡ് റൂം',
    tools: 'ടൂളുകൾ',
    signOut: 'സൈൻ ഔട്ട്',
    attach: 'അറ്റാച്ച്',
    camera: 'ക്യാമറ',
    gallery: 'ഗാലറി / ഫയലുകൾ',
    send: 'അയയ്ക്കുക',
    sending: 'അയയ്ക്കുന്നു...',
    uploading: 'അപ്‌ലോഡ് ചെയ്യുന്നു...',
    typeMessage: 'സന്ദേശം ടൈപ്പ് ചെയ്യുക',
    emptyThread: 'നിങ്ങളുടെ ഡോക്യുമെന്റ് ഫോട്ടോ അയയ്ക്കുക അല്ലെങ്കിൽ താഴെ സന്ദേശം ടൈപ്പ് ചെയ്യുക.'
  }
};

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return typeof value === 'string' && value in CAPTAIN_TRANSLATIONS;
}

export function getSavedLanguage(): SupportedLanguage {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

export function saveLanguage(lang: SupportedLanguage): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}

export function getCaptainTranslations(lang: SupportedLanguage): CaptainTranslations {
  return CAPTAIN_TRANSLATIONS[lang] ?? CAPTAIN_TRANSLATIONS.en;
}

export function getLanguageOption(lang: string | undefined): LanguageOption | null {
  if (!isSupportedLanguage(lang)) return null;
  return LANGUAGE_OPTIONS.find((opt) => opt.code === lang) ?? null;
}
