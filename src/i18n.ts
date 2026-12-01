import i18n from "i18next";
import { initReactI18next } from "react-i18next";

export const LANGUAGE_CODES = [
  "en",
  "hi",
  "ta",
  "te",
  "kn",
  "ml",
  "bn",
  "mr",
  "gu",
  "as",
  "or",
] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

let languagePreferenceRevision = 0;

export function getLanguagePreferenceRevision() {
  return languagePreferenceRevision;
}

export function markLanguagePreferenceChanged() {
  languagePreferenceRevision += 1;
}

export function isSupportedLanguage(
  language: string | null | undefined
): language is LanguageCode {
  return LANGUAGE_CODES.some((code) => code === language);
}

function getInitialLanguage(): LanguageCode {
  try {
    const savedLanguage = window.localStorage.getItem("user-language");
    return isSupportedLanguage(savedLanguage) ? savedLanguage : "en";
  } catch (error) {
    console.error("Unable to read the saved language preference:", error);
    return "en";
  }
}

const resources = {
  en: {
    translation: {
      common: { back: "Back" },
      settings: {
        profile: "Profile",
        language: "Language",
        preferencesSection: "Preferences",
        accountSection: "Account",
        supportSection: "Support",
        editProfile: "Edit Profile",
        privacyData: "Privacy & Data",
        helpFaq: "Help & FAQ",
        contactUs: "Contact Us",
        signOut: "Sign Out",
      },
      profile: {
        languageSaveError: "Unable to save your language preference. Please try again.",
        signingOut: "Signing out…",
        savingLanguage: "Saving language…",
      },
    },
  },
  hi: {
    translation: {
      common: { back: "वापस" },
      settings: {
        profile: "प्रोफ़ाइल",
        language: "भाषा",
        preferencesSection: "प्राथमिकताएं",
        accountSection: "खाता",
        supportSection: "सहायता",
        editProfile: "प्रोफ़ाइल संपादित करें",
        privacyData: "गोपनीयता और डेटा",
        helpFaq: "सहायता और अक्सर पूछे जाने वाले प्रश्न",
        contactUs: "हमसे संपर्क करें",
        signOut: "साइन आउट",
      },
      profile: {
        languageSaveError: "भाषा प्राथमिकता सहेजी नहीं जा सकी। कृपया पुनः प्रयास करें।",
        signingOut: "साइन आउट हो रहा है…",
        savingLanguage: "भाषा सहेजी जा रही है…",
      },
    },
  },
  ta: {
    translation: {
      common: { back: "பின்னோக்கி" },
      settings: {
        profile: "சுயவிவரம்",
        language: "மொழி",
        preferencesSection: "விருப்பத்தேர்வுகள்",
        accountSection: "கணக்கு",
        supportSection: "ஆதரவு",
        editProfile: "சுயவிவரத்தை திருத்து",
        privacyData: "தனியுரிமை மற்றும் தரவு",
        helpFaq: "உதவி மற்றும் FAQகள்",
        contactUs: "எங்களை தொடர்பு கொள்ளவும்",
        signOut: "வெளியேறு",
      },
      profile: {
        languageSaveError: "மொழி விருப்பத்தைச் சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.",
        signingOut: "வெளியேறுகிறது…",
        savingLanguage: "மொழி சேமிக்கப்படுகிறது…",
      },
    },
  },
  te: {
    translation: {
      common: { back: "వెనక్కి" },
      settings: {
        profile: "ప్రొఫైల్",
        language: "భాష",
        preferencesSection: "ప్రాధాన్యతలు",
        accountSection: "ఖాతా",
        supportSection: "మద్దతు",
        editProfile: "ప్రొఫైల్ సవరించండి",
        privacyData: "గోప్యత & డేటా",
        helpFaq: "సహాయం & ఫైక్స్ (FAQ)",
        contactUs: "మమ్మల్ని సంప్రదించండి",
        signOut: "సైన్ అవుట్",
      },
      profile: {
        languageSaveError: "భాష ప్రాధాన్యతను సేవ్ చేయలేకపోయాము. మళ్లీ ప్రయత్నించండి.",
        signingOut: "సైన్ అవుట్ అవుతోంది…",
        savingLanguage: "భాషను సేవ్ చేస్తోంది…",
      },
    },
  },
  kn: {
    translation: {
      common: { back: "ಹಿಂದೆ" },
      settings: {
        profile: "ಪ್ರೊಫೈಲ್",
        language: "ಭಾಷೆ",
        preferencesSection: "ಆದ್ಯತೆಗಳು",
        accountSection: "ಖಾತೆ",
        supportSection: "ಬೆಂಬಲ",
        editProfile: "ಪ್ರೊಫೈಲ್ ಸಂಪಾದಿಸಿ",
        privacyData: "ಗೌಪ್ಯತೆ ಮತ್ತು ಡೇಟಾ",
        helpFaq: "ಸಹಾಯ ಮತ್ತು FAQ ಗಳು",
        contactUs: "ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ",
        signOut: "ಸೈನ್ ಔಟ್",
      },
      profile: {
        languageSaveError: "ಭಾಷೆಯ ಆದ್ಯತೆಯನ್ನು ಉಳಿಸಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
        signingOut: "ಸೈನ್ ಔಟ್ ಆಗುತ್ತಿದೆ…",
        savingLanguage: "ಭಾಷೆಯನ್ನು ಉಳಿಸಲಾಗುತ್ತಿದೆ…",
      },
    },
  },
  ml: {
    translation: {
      common: { back: "പിന്നിലേക്ക്" },
      settings: {
        profile: "പ്രൊഫൈൽ",
        language: "ഭാഷ",
        preferencesSection: "മുൻഗണനകൾ",
        accountSection: "അക്കൗണ്ട്",
        supportSection: "പിന്തുണ",
        editProfile: "പ്രൊഫൈൽ തിരുത്തുക",
        privacyData: "സ്വകാര്യതയും ഡാറ്റയും",
        helpFaq: "സഹായവും ചോദ്യങ്ങളും",
        contactUs: "ഞങ്ങളെ ബന്ധപ്പെടുക",
        signOut: "സൈൻ ഔട്ട് ചെയ്യുക",
      },
      profile: {
        languageSaveError: "ഭാഷാ മുൻഗണന സംരക്ഷിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.",
        signingOut: "സൈൻ ഔട്ട് ചെയ്യുന്നു…",
        savingLanguage: "ഭാഷ സംരക്ഷിക്കുന്നു…",
      },
    },
  },
  bn: {
    translation: {
      common: { back: "ফিরে যান" },
      settings: {
        profile: "প্রোফাইল",
        language: "ভাষা",
        preferencesSection: "পছন্দসমূহ",
        accountSection: "অ্যাকাউন্ট",
        supportSection: "সহায়তা",
        editProfile: "প্রোফাইল সম্পাদনা করুন",
        privacyData: "গোপনীয়তা ও ডেটা",
        helpFaq: "সাহায্য এবং জিজ্ঞাসা (FAQ)",
        contactUs: "আমাদের সাথে যোগাযোগ করুন",
        signOut: "সাইন আউট",
      },
      profile: {
        languageSaveError: "ভাষার পছন্দ সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।",
        signingOut: "সাইন আউট হচ্ছে…",
        savingLanguage: "ভাষা সংরক্ষণ করা হচ্ছে…",
      },
    },
  },
  mr: {
    translation: {
      common: { back: "मागे" },
      settings: {
        profile: "प्रोफाइल",
        language: "भाषा",
        preferencesSection: "प्राधान्ये",
        accountSection: "खाते",
        supportSection: "समर्थन",
        editProfile: "प्रोफाइल संपादित करा",
        privacyData: "गोपनीयता आणि डेटा",
        helpFaq: "मदत आणि वारंवार विचारले जाणारे प्रश्न",
        contactUs: "आमच्याशी संपर्क साधा",
        signOut: "साइन आउट करा",
      },
      profile: {
        languageSaveError: "भाषेची पसंती जतन करता आली नाही. कृपया पुन्हा प्रयत्न करा.",
        signingOut: "साइन आउट होत आहे…",
        savingLanguage: "भाषा जतन करत आहे…",
      },
    },
  },
  gu: {
    translation: {
      common: { back: "પાછા" },
      settings: {
        profile: "પ્રોફાઇલ",
        language: "ભાષા",
        preferencesSection: "પસંદગીઓ",
        accountSection: "ખાતું",
        supportSection: "સહાયતા",
        editProfile: "પ્રોફાઇલ સંપાદિત કરો",
        privacyData: "ગોપનીયતા અને ડેટા",
        helpFaq: "મદદ અને પ્રશ્નો (FAQ)",
        contactUs: "અમારો સંપર્ક કરો",
        signOut: "સાઇન આઉટ",
      },
      profile: {
        languageSaveError: "ભાષાની પસંદગી સાચવી શકાઈ નથી. કૃપા કરીને ફરી પ્રયાસ કરો.",
        signingOut: "સાઇન આઉટ થઈ રહ્યું છે…",
        savingLanguage: "ભાષા સાચવી રહ્યું છે…",
      },
    },
  },
  as: {
    translation: {
      common: { back: "পিছলৈ" },
      settings: {
        profile: "প্ৰফাইল",
        language: "ভাষা",
        preferencesSection: "পছন্দসমূহ",
        accountSection: "একাউণ্ট",
        supportSection: "সহায়",
        editProfile: "প্ৰফাইল সম্পাদনা কৰক",
        privacyData: "গোপনীয়তা আৰু তথ্য",
        helpFaq: "সাহায্য আৰু প্ৰশ্ন (FAQ)",
        contactUs: "আমাৰ সৈতে যোগাযোগ কৰক",
        signOut: "ছাইন আউট কৰক",
      },
      profile: {
        languageSaveError: "ভাষাৰ পছন্দ সংৰক্ষণ কৰিব পৰা নগ'ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।",
        signingOut: "ছাইন আউট হৈ আছে…",
        savingLanguage: "ভাষা সংৰক্ষণ কৰা হৈছে…",
      },
    },
  },
  or: {
    translation: {
      common: { back: "ପଛକୁ" },
      settings: {
        profile: "ପ୍ରୋଫାଇଲ୍",
        language: "ଭାଷା",
        preferencesSection: "ପସନ୍ଦ",
        accountSection: "ଖାତା",
        supportSection: "ସହାୟତା",
        editProfile: "ପ୍ରୋଫାଇଲ୍ ଏଡିଟ୍ କରନ୍ତୁ",
        privacyData: "ଗୋପନୀୟତା ଏବଂ ଡାଟା",
        helpFaq: "ସାହାଯ୍ୟ ଏବଂ ପ୍ରଶ୍ନ (FAQ)",
        contactUs: "ଆମ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ",
        signOut: "ସାଇନ୍ ଆଉଟ୍ କରନ୍ତୁ",
      },
      profile: {
        languageSaveError: "ଭାଷା ପସନ୍ଦ ସଞ୍ଚୟ ହୋଇପାରିଲା ନାହିଁ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
        signingOut: "ସାଇନ୍ ଆଉଟ୍ ହେଉଛି…",
        savingLanguage: "ଭାଷା ସଞ୍ଚୟ ହେଉଛି…",
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: getInitialLanguage(),
  fallbackLng: "en",
  supportedLngs: LANGUAGE_CODES,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export default i18n;
