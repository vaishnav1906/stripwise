// "Find by condition": for people who don't know a medicine's name. Information only, NOT a diagnosis and NOT a
// recommendation: for each common condition, the ingredients commonly used for it (each one is in the official Jan
// Aushadhi list), and when to see a doctor instead. No doses: those depend on the person, and the pharmacist or doctor
// decides. Every entry needs a pharmacist's review before this section leaves draft (see REVIEW_STATUS).
import type { Lang } from "./i18n";

export type L = Record<Lang, string>;

export type Ingredient = {
  /** what is searched for (an ingredient name the official list uses) */
  query: string;
  name: L;
  /** what it is, in a few plain words */
  note: L;
};

export type Condition = {
  id: string;
  /** "everyday": often bought at a pharmacy after asking the pharmacist; "doctor": long-term, prescription only */
  kind: "everyday" | "doctor";
  name: L;
  /** words people type: English, Hindi, Marathi, and Hindi/Marathi written in English letters */
  words: string[];
  ingredients: Ingredient[];
  doctor: L;
};

export const REVIEW_STATUS = "Draft: to be reviewed by a registered pharmacist before this section is presented as final.";

const L = (en: string, hi: string, mr: string): L => ({ en, hi, mr });

export const CONDITIONS: Condition[] = [
  {
    id: "constipation",
    kind: "everyday",
    name: L("Constipation", "कब्ज़", "बद्धकोष्ठता"),
    words: ["constipation", "constipated", "kabz", "kabj", "qabz", "कब्ज", "कब्ज़", "बद्धकोष्ठता", "potsaf", "pet saaf", "motion problem", "hard stool"],
    ingredients: [
      { query: "ispaghula", name: L("Ispaghula (isabgol) husk", "इसबगोल (इस्पघुला) भूसी", "इसबगोल भुसा"), note: L("fibre that softens stool", "फ़ाइबर जो मल को नरम करता है", "मल मऊ करणारे तंतुमय पदार्थ") },
      { query: "lactulose", name: L("Lactulose", "लैक्टुलोज़", "लॅक्टुलोज"), note: L("a syrup that draws water into the bowel", "सिरप जो आँत में पानी खींचता है", "आतड्यात पाणी ओढणारे सिरप") },
      { query: "bisacodyl", name: L("Bisacodyl", "बिसाकोडिल", "बिसाकोडिल"), note: L("a stimulant laxative, for short-term use", "उत्तेजक जुलाब, थोड़े समय के लिए", "उत्तेजक रेचक, थोड्या काळासाठी") },
    ],
    doctor: L(
      "it lasts more than 2 weeks, there is blood in the stool, severe stomach pain, or weight loss you can't explain.",
      "2 हफ़्ते से ज़्यादा रहे, मल में खून हो, पेट में तेज़ दर्द हो, या बिना कारण वज़न घटे।",
      "2 आठवड्यांपेक्षा जास्त राहिली, मलात रक्त दिसले, पोटात तीव्र वेदना असल्या, किंवा कारणाशिवाय वजन घटले.",
    ),
  },
  {
    id: "acidity",
    kind: "everyday",
    name: L("Acidity and heartburn", "एसिडिटी और सीने में जलन", "आम्लपित्त आणि छातीत जळजळ"),
    words: ["acidity", "acid", "heartburn", "gastric", "gas acidity", "reflux", "gerd", "एसिडिटी", "जलन", "seene mein jalan", "pitt", "पित्त", "आम्लपित्त", "khatte dakar"],
    ingredients: [
      { query: "pantoprazole", name: L("Pantoprazole", "पैंटोप्राज़ोल", "पॅन्टोप्राझोल"), note: L("reduces stomach acid", "पेट का एसिड कम करता है", "पोटातील आम्ल कमी करते") },
      { query: "omeprazole", name: L("Omeprazole", "ओमेप्राज़ोल", "ओमेप्राझोल"), note: L("reduces stomach acid", "पेट का एसिड कम करता है", "पोटातील आम्ल कमी करते") },
      { query: "famotidine", name: L("Famotidine", "फ़ैमोटिडीन", "फॅमोटिडीन"), note: L("reduces stomach acid", "पेट का एसिड कम करता है", "पोटातील आम्ल कमी करते") },
    ],
    doctor: L(
      "you have chest pain (it can be the heart), trouble swallowing, vomit blood or pass black stools, or it lasts more than 2 weeks.",
      "सीने में दर्द हो (दिल की तकलीफ़ हो सकती है), निगलने में दिक्कत हो, खून की उल्टी या काला मल हो, या 2 हफ़्ते से ज़्यादा रहे।",
      "छातीत दुखत असेल (हृदयाचा त्रास असू शकतो), गिळायला त्रास होत असेल, रक्ताची उलटी किंवा काळा मल होत असेल, किंवा 2 आठवड्यांपेक्षा जास्त राहिली.",
    ),
  },
  {
    id: "fever",
    kind: "everyday",
    name: L("Fever", "बुख़ार", "ताप"),
    words: ["fever", "temperature", "bukhar", "bukhaar", "बुखार", "बुख़ार", "ताप", "taap", "tap"],
    ingredients: [
      { query: "paracetamol", name: L("Paracetamol", "पैरासिटामोल", "पॅरासिटामॉल"), note: L("lowers fever and eases pain", "बुख़ार और दर्द कम करता है", "ताप आणि वेदना कमी करते") },
    ],
    doctor: L(
      "it is above 103°F (39.4°C), lasts more than 3 days, comes with a stiff neck, rash, confusion or difficulty breathing, or a baby under 3 months has any fever.",
      "103°F (39.4°C) से ज़्यादा हो, 3 दिन से ज़्यादा रहे, गर्दन अकड़े, दाने निकलें, भ्रम हो या साँस लेने में तकलीफ़ हो, या 3 महीने से छोटे बच्चे को ज़रा भी बुख़ार हो।",
      "103°F (39.4°C) पेक्षा जास्त असेल, 3 दिवसांपेक्षा जास्त राहिला, मान ताठ झाली, पुरळ, गोंधळ किंवा श्वास घ्यायला त्रास झाला, किंवा 3 महिन्यांपेक्षा लहान बाळाला कोणताही ताप आला.",
    ),
  },
  {
    id: "pain",
    kind: "everyday",
    name: L("Headache and body pain", "सिरदर्द और बदन दर्द", "डोकेदुखी आणि अंगदुखी"),
    words: ["pain", "headache", "body pain", "body ache", "toothache", "period pain", "sir dard", "sardard", "badan dard", "dard", "सिरदर्द", "दर्द", "बदन दर्द", "डोकेदुखी", "अंगदुखी", "dukhne"],
    ingredients: [
      { query: "paracetamol", name: L("Paracetamol", "पैरासिटामोल", "पॅरासिटामॉल"), note: L("for pain and fever; gentle on the stomach", "दर्द और बुख़ार के लिए; पेट पर हल्का", "वेदना आणि तापासाठी; पोटाला सौम्य") },
      { query: "ibuprofen", name: L("Ibuprofen", "आइबुप्रोफ़ेन", "आयबुप्रोफेन"), note: L("eases pain and swelling; take after food", "दर्द और सूजन कम करता है; खाने के बाद लें", "वेदना आणि सूज कमी करते; जेवणानंतर घ्या") },
    ],
    doctor: L(
      "a headache is sudden and severe, follows an injury, comes with weakness, numbness or trouble speaking, or any pain keeps coming back.",
      "सिरदर्द अचानक और तेज़ हो, चोट के बाद हो, कमज़ोरी, सुन्नपन या बोलने में दिक्कत के साथ हो, या कोई भी दर्द बार-बार लौटे।",
      "डोकेदुखी अचानक आणि तीव्र असेल, दुखापतीनंतर झाली, अशक्तपणा, बधिरपणा किंवा बोलायला त्रासासोबत असेल, किंवा कोणतीही वेदना पुन्हा पुन्हा होत असेल.",
    ),
  },
  {
    id: "allergy",
    kind: "everyday",
    name: L("Allergy, sneezing and itching", "एलर्जी, छींक और खुजली", "ॲलर्जी, शिंका आणि खाज"),
    words: ["allergy", "allergic", "sneezing", "sneeze", "itching", "itch", "hives", "runny nose", "elargy", "chheenk", "khujli", "एलर्जी", "छींक", "खुजली", "ॲलर्जी", "शिंका", "खाज"],
    ingredients: [
      { query: "cetirizine", name: L("Cetirizine", "सेटिरिज़िन", "सेटिरिझिन"), note: L("an antihistamine; can cause drowsiness", "एंटीहिस्टामिन; नींद ला सकता है", "अँटिहिस्टामिन; झोप येऊ शकते") },
      { query: "levocetirizine", name: L("Levocetirizine", "लेवोसेटिरिज़िन", "लेव्होसेटिरिझिन"), note: L("an antihistamine; can cause drowsiness", "एंटीहिस्टामिन; नींद ला सकता है", "अँटिहिस्टामिन; झोप येऊ शकते") },
      { query: "fexofenadine", name: L("Fexofenadine", "फ़ेक्सोफ़ेनाडीन", "फेक्सोफेनाडीन"), note: L("an antihistamine; less drowsy", "एंटीहिस्टामिन; कम नींद", "अँटिहिस्टामिन; कमी झोप") },
    ],
    doctor: L(
      "the face, lips or tongue swell, or breathing becomes difficult: that is an emergency, go to a hospital at once.",
      "चेहरा, होंठ या जीभ सूज जाए, या साँस लेने में तकलीफ़ हो: यह आपात स्थिति है, तुरंत अस्पताल जाएँ।",
      "चेहरा, ओठ किंवा जीभ सुजली, किंवा श्वास घ्यायला त्रास झाला: ही आणीबाणी आहे, लगेच रुग्णालयात जा.",
    ),
  },
  {
    id: "cough",
    kind: "everyday",
    name: L("Cough", "खाँसी", "खोकला"),
    words: ["cough", "dry cough", "wet cough", "khansi", "khaansi", "khasi", "खांसी", "खाँसी", "खोकला", "khokla"],
    ingredients: [
      { query: "dextromethorphan", name: L("Dextromethorphan", "डेक्सट्रोमेथॉर्फ़न", "डेक्स्ट्रोमेथॉर्फन"), note: L("for a dry cough", "सूखी खाँसी के लिए", "कोरड्या खोकल्यासाठी") },
      { query: "ambroxol", name: L("Ambroxol", "एम्ब्रॉक्सोल", "अँब्रॉक्सोल"), note: L("loosens phlegm in a wet cough", "बलगम वाली खाँसी में कफ़ ढीला करता है", "कफ असलेल्या खोकल्यात कफ सैल करते") },
    ],
    doctor: L(
      "it lasts more than 3 weeks, you cough up blood, feel breathless, have a high fever, or a child's breathing is fast or noisy.",
      "3 हफ़्ते से ज़्यादा रहे, खाँसी में खून आए, साँस फूले, तेज़ बुख़ार हो, या बच्चे की साँस तेज़ या आवाज़ वाली हो।",
      "3 आठवड्यांपेक्षा जास्त राहिला, खोकल्यात रक्त आले, धाप लागली, जास्त ताप आला, किंवा मुलाचा श्वास जलद किंवा आवाज करणारा असेल.",
    ),
  },
  {
    id: "diarrhoea",
    kind: "everyday",
    name: L("Loose motions (diarrhoea)", "दस्त (लूज़ मोशन)", "जुलाब (अतिसार)"),
    words: ["diarrhoea", "diarrhea", "loose motion", "loose motions", "dast", "दस्त", "loose", "pet kharab", "जुलाब", "अतिसार", "julab"],
    ingredients: [
      { query: "oral rehydration salts", name: L("ORS (oral rehydration salts)", "ओआरएस (घोल)", "ओआरएस (द्रावण)"), note: L("replaces lost water and salts: the most important step", "शरीर का खोया पानी और नमक लौटाता है: सबसे ज़रूरी", "शरीरातून गेलेले पाणी आणि क्षार भरून काढते: सर्वात महत्त्वाचे") },
      { query: "racecadotril", name: L("Racecadotril", "रेसकैडोट्रिल", "रेसकॅडोट्रिल"), note: L("reduces the water lost in loose motions", "दस्त में पानी का नुकसान कम करता है", "जुलाबातून जाणारे पाणी कमी करते") },
    ],
    doctor: L(
      "there is blood in the stool, high fever, signs of dehydration (very little urine, dizziness, dry mouth), it lasts more than 2 days, or it is a young child or an elderly person.",
      "मल में खून हो, तेज़ बुख़ार हो, पानी की कमी के लक्षण हों (बहुत कम पेशाब, चक्कर, मुँह सूखना), 2 दिन से ज़्यादा रहे, या छोटा बच्चा या बुज़ुर्ग हो।",
      "मलात रक्त असेल, जास्त ताप असेल, पाणी कमी झाल्याची लक्षणे असतील (खूप कमी लघवी, चक्कर, तोंड कोरडे), 2 दिवसांपेक्षा जास्त राहिले, किंवा लहान मूल किंवा वृद्ध व्यक्ती असेल.",
    ),
  },
  {
    id: "vomiting",
    kind: "everyday",
    name: L("Nausea and vomiting", "जी मिचलाना और उल्टी", "मळमळ आणि उलटी"),
    words: ["vomiting", "vomit", "nausea", "ulti", "ulty", "उल्टी", "उलटी", "ji michlana", "मळमळ", "मतली"],
    ingredients: [
      { query: "oral rehydration salts", name: L("ORS (oral rehydration salts)", "ओआरएस (घोल)", "ओआरएस (द्रावण)"), note: L("small sips often, to replace lost fluids", "थोड़ा-थोड़ा बार-बार, खोया पानी लौटाने के लिए", "थोडे थोडे वारंवार, गेलेले पाणी भरून काढण्यासाठी") },
      { query: "ondansetron", name: L("Ondansetron", "ओंडानसेट्रॉन", "ऑन्डान्सेट्रॉन"), note: L("stops nausea and vomiting", "जी मिचलाना और उल्टी रोकता है", "मळमळ आणि उलटी थांबवते") },
      { query: "domperidone", name: L("Domperidone", "डॉमपेरिडोन", "डॉम्पेरिडोन"), note: L("eases nausea", "जी मिचलाना कम करता है", "मळमळ कमी करते") },
    ],
    doctor: L(
      "you can't keep fluids down for a day, there is blood in the vomit, severe stomach pain, signs of dehydration, or it follows a head injury.",
      "एक दिन तक कुछ भी पेट में न टिके, उल्टी में खून हो, पेट में तेज़ दर्द हो, पानी की कमी के लक्षण हों, या सिर पर चोट के बाद हो।",
      "एक दिवस काहीच पोटात टिकत नसेल, उलटीत रक्त असेल, पोटात तीव्र वेदना असतील, पाणी कमी झाल्याची लक्षणे असतील, किंवा डोक्याला मार लागल्यानंतर झाली.",
    ),
  },
  {
    id: "blocked-nose",
    kind: "everyday",
    name: L("Blocked nose (cold)", "बंद नाक (ज़ुकाम)", "बंद नाक (सर्दी)"),
    words: ["blocked nose", "stuffy nose", "cold", "common cold", "nose block", "zukam", "jukam", "nazla", "ज़ुकाम", "जुकाम", "बंद नाक", "सर्दी", "sardi"],
    ingredients: [
      { query: "xylometazoline", name: L("Xylometazoline nasal drops", "ज़ाइलोमेटाज़ोलिन नेज़ल ड्रॉप्स", "झायलोमेटाझोलिन नाकातील थेंब"), note: L("opens a blocked nose; use for a few days only", "बंद नाक खोलता है; केवल कुछ दिन इस्तेमाल करें", "बंद नाक मोकळे करते; फक्त काही दिवस वापरा") },
      { query: "oxymetazoline", name: L("Oxymetazoline nasal drops", "ऑक्सीमेटाज़ोलिन नेज़ल ड्रॉप्स", "ऑक्सिमेटाझोलिन नाकातील थेंब"), note: L("opens a blocked nose; use for a few days only", "बंद नाक खोलता है; केवल कुछ दिन इस्तेमाल करें", "बंद नाक मोकळे करते; फक्त काही दिवस वापरा") },
    ],
    doctor: L(
      "it lasts more than 10 days, comes with a high fever or face pain, or a baby has trouble feeding or breathing.",
      "10 दिन से ज़्यादा रहे, तेज़ बुख़ार या चेहरे में दर्द हो, या बच्चे को दूध पीने या साँस लेने में दिक्कत हो।",
      "10 दिवसांपेक्षा जास्त राहिले, जास्त ताप किंवा चेहऱ्यात वेदना असतील, किंवा बाळाला दूध पिण्यास किंवा श्वास घेण्यास त्रास होत असेल.",
    ),
  },
  {
    id: "sprain",
    kind: "everyday",
    name: L("Sprain and muscle pain", "मोच और मांसपेशियों में दर्द", "मुरगळा आणि स्नायूदुखी"),
    words: ["sprain", "muscle pain", "back pain", "joint pain", "moch", "मोच", "kamar dard", "कमर दर्द", "मुरगळा", "स्नायूदुखी", "pith dukhi"],
    ingredients: [
      { query: "diclofenac gel", name: L("Diclofenac gel", "डाइक्लोफ़ेनाक जेल", "डायक्लोफेनाक जेल"), note: L("rubbed on the skin over the pain", "दर्द वाली जगह त्वचा पर लगाएँ", "दुखणाऱ्या जागी त्वचेवर लावा") },
      { query: "paracetamol", name: L("Paracetamol", "पैरासिटामोल", "पॅरासिटामॉल"), note: L("for pain, by mouth", "दर्द के लिए, खाने वाली", "वेदनेसाठी, तोंडाने") },
    ],
    doctor: L(
      "you can't put weight on it, there is severe swelling, the shape looks wrong, it is numb, or it isn't better in a week.",
      "उस पर वज़न न डाल पाएँ, बहुत सूजन हो, आकार बिगड़ा दिखे, सुन्न हो, या एक हफ़्ते में ठीक न हो।",
      "त्यावर भार टाकता येत नसेल, खूप सूज असेल, आकार बिघडलेला दिसत असेल, बधिर असेल, किंवा एका आठवड्यात बरे झाले नाही.",
    ),
  },
  {
    id: "fungal",
    kind: "everyday",
    name: L("Fungal skin infection (ringworm, itching)", "फंगल त्वचा संक्रमण (दाद, खुजली)", "बुरशीजन्य त्वचा संसर्ग (गजकर्ण, खाज)"),
    words: ["fungal", "fungus", "ringworm", "jock itch", "athlete's foot", "daad", "dad", "दाद", "फंगल", "गजकर्ण", "gajkarna", "khujli daad"],
    ingredients: [
      { query: "clotrimazole", name: L("Clotrimazole cream", "क्लोट्रिमाज़ोल क्रीम", "क्लोट्रिमाझोल क्रीम"), note: L("an antifungal cream", "फंगसरोधी क्रीम", "बुरशीविरोधी क्रीम") },
      { query: "luliconazole", name: L("Luliconazole cream", "लुलिकोनाज़ोल क्रीम", "लुलिकोनाझोल क्रीम"), note: L("an antifungal cream", "फंगसरोधी क्रीम", "बुरशीविरोधी क्रीम") },
    ],
    doctor: L(
      "it keeps spreading, isn't better after 2 weeks of cream, is on the scalp or nails, or you have diabetes. Avoid steroid creams for fungal rashes unless a doctor prescribes them.",
      "फैलता रहे, 2 हफ़्ते क्रीम लगाने के बाद भी ठीक न हो, सिर की त्वचा या नाखून पर हो, या आपको डायबिटीज़ हो। डॉक्टर के कहे बिना फंगल दाने पर स्टेरॉयड क्रीम न लगाएँ।",
      "पसरत राहिला, 2 आठवडे क्रीम लावूनही बरा झाला नाही, डोक्याच्या त्वचेवर किंवा नखांवर असेल, किंवा तुम्हाला मधुमेह असेल. डॉक्टरांनी सांगितल्याशिवाय बुरशीजन्य पुरळावर स्टेरॉइड क्रीम लावू नका.",
    ),
  },
  {
    id: "worms",
    kind: "everyday",
    name: L("Worms (deworming)", "पेट के कीड़े", "जंत (कृमी)"),
    words: ["worms", "deworming", "deworm", "stomach worms", "pet ke keede", "keede", "कीड़े", "पेट के कीड़े", "जंत", "कृमी", "jant"],
    ingredients: [
      { query: "albendazole", name: L("Albendazole", "एल्बेंडाज़ोल", "अल्बेंडाझोल"), note: L("treats common intestinal worms", "आँत के आम कीड़ों का इलाज", "आतड्यातील सामान्य जंतांवर उपचार") },
    ],
    doctor: L(
      "it is for a child under 2, during pregnancy, or symptoms continue after treatment.",
      "2 साल से छोटे बच्चे के लिए हो, गर्भावस्था में हो, या इलाज के बाद भी लक्षण रहें।",
      "2 वर्षांपेक्षा लहान मुलासाठी असेल, गर्भारपणात असेल, किंवा उपचारानंतरही लक्षणे राहिली.",
    ),
  },
  {
    id: "calcium-vitamin-d",
    kind: "everyday",
    name: L("Calcium and vitamin D", "कैल्शियम और विटामिन डी", "कॅल्शियम आणि व्हिटॅमिन डी"),
    words: ["calcium", "vitamin d", "vit d", "bone", "bones", "haddi", "हड्डी", "कैल्शियम", "विटामिन डी", "कॅल्शियम", "हाडे"],
    ingredients: [
      { query: "cholecalciferol", name: L("Cholecalciferol (vitamin D3)", "कोलेकैल्सिफ़ेरॉल (विटामिन डी3)", "कोलेकॅल्सिफेरॉल (व्हिटॅमिन डी3)"), note: L("vitamin D; high-strength doses are weekly or monthly", "विटामिन डी; तेज़ खुराक हफ़्ते या महीने में एक बार", "व्हिटॅमिन डी; जास्त ताकदीचे डोस आठवड्यातून किंवा महिन्यातून एकदा") },
      { query: "calcium carbonate", name: L("Calcium carbonate", "कैल्शियम कार्बोनेट", "कॅल्शियम कार्बोनेट"), note: L("calcium, often with vitamin D3", "कैल्शियम, अक्सर विटामिन डी3 के साथ", "कॅल्शियम, बऱ्याचदा व्हिटॅमिन डी3 सोबत") },
    ],
    doctor: L(
      "before taking high-strength vitamin D for long: a blood test shows whether you need it, and too much is harmful.",
      "लंबे समय तक तेज़ खुराक वाला विटामिन डी लेने से पहले: खून की जाँच बताती है कि ज़रूरत है या नहीं, और ज़्यादा मात्रा नुक़सान करती है।",
      "जास्त ताकदीचे व्हिटॅमिन डी दीर्घकाळ घेण्यापूर्वी: रक्त तपासणीतून गरज आहे का ते कळते, आणि जास्त प्रमाण अपायकारक असते.",
    ),
  },
  {
    id: "anaemia",
    kind: "everyday",
    name: L("Low iron (anaemia)", "ख़ून की कमी (एनीमिया)", "रक्ताची कमतरता (ॲनिमिया)"),
    words: ["anaemia", "anemia", "low iron", "iron", "low hemoglobin", "low haemoglobin", "khoon ki kami", "ख़ून की कमी", "खून की कमी", "एनीमिया", "रक्ताची कमतरता", "ॲनिमिया"],
    ingredients: [
      { query: "folic acid", name: L("Folic acid", "फ़ोलिक एसिड", "फॉलिक ॲसिड"), note: L("a B vitamin, also important in pregnancy", "एक बी विटामिन, गर्भावस्था में भी ज़रूरी", "एक बी व्हिटॅमिन, गर्भारपणातही महत्त्वाचे") },
      { query: "iron", name: L("Iron (with folic acid)", "आयरन (फ़ोलिक एसिड के साथ)", "लोह (फॉलिक ॲसिडसोबत)"), note: L("replaces iron", "आयरन की कमी पूरी करता है", "लोहाची कमतरता भरून काढते") },
    ],
    doctor: L(
      "first, for a blood test: tiredness and paleness have many causes, and the cause of anaemia needs finding.",
      "पहले, खून की जाँच के लिए: थकान और पीलेपन के कई कारण होते हैं, और एनीमिया का कारण पता करना ज़रूरी है।",
      "आधी रक्त तपासणीसाठी: थकवा आणि फिकटपणाची अनेक कारणे असतात, आणि ॲनिमियाचे कारण शोधणे गरजेचे आहे.",
    ),
  },
  {
    id: "mouth-ulcer",
    kind: "everyday",
    name: L("Mouth ulcers", "मुँह के छाले", "तोंड येणे (तोंडातील व्रण)"),
    words: ["mouth ulcer", "mouth ulcers", "ulcer", "canker sore", "chhale", "chale", "छाले", "मुँह के छाले", "तोंड येणे", "व्रण"],
    ingredients: [
      { query: "triamcinolone", name: L("Triamcinolone mouth ulcer gel", "ट्रायमसिनोलोन माउथ अल्सर जेल", "ट्रायॅम्सिनोलोन तोंडातील व्रणाचे जेल"), note: L("applied on the ulcer", "छाले पर लगाएँ", "व्रणावर लावा") },
    ],
    doctor: L(
      "an ulcer lasts more than 2–3 weeks, keeps coming back, or is painless and hard: those need checking.",
      "छाला 2–3 हफ़्ते से ज़्यादा रहे, बार-बार हो, या दर्द रहित और सख़्त हो: इनकी जाँच ज़रूरी है।",
      "व्रण 2–3 आठवड्यांपेक्षा जास्त राहिला, पुन्हा पुन्हा होत असेल, किंवा वेदनारहित आणि कडक असेल: त्यांची तपासणी गरजेची आहे.",
    ),
  },
  // ---------------------------------------------------------------- long-term: prescription only
  {
    id: "diabetes",
    kind: "doctor",
    name: L("Diabetes (high blood sugar)", "डायबिटीज़ (शुगर)", "मधुमेह (साखर)"),
    words: ["diabetes", "sugar", "blood sugar", "madhumeh", "शुगर", "डायबिटीज", "डायबिटीज़", "मधुमेह", "साखर", "sakhar"],
    ingredients: [
      { query: "metformin", name: L("Metformin", "मेटफ़ॉर्मिन", "मेटफॉर्मिन"), note: L("the most common first medicine", "सबसे आम पहली दवा", "सर्वात सामान्य पहिले औषध") },
      { query: "glimepiride", name: L("Glimepiride", "ग्लिमेपिराइड", "ग्लिमेपिराइड"), note: L("increases insulin release", "इंसुलिन बढ़ाता है", "इन्सुलिन वाढवते") },
    ],
    doctor: L(
      "always: the medicine and dose depend on your tests. Never start, stop or switch without your doctor.",
      "हमेशा: दवा और खुराक आपकी जाँच पर निर्भर करती है। डॉक्टर के बिना कभी शुरू, बंद या बदलें नहीं।",
      "नेहमी: औषध आणि डोस तुमच्या तपासण्यांवर अवलंबून असतो. डॉक्टरांशिवाय कधीही सुरू, बंद किंवा बदलू नका.",
    ),
  },
  {
    id: "blood-pressure",
    kind: "doctor",
    name: L("High blood pressure", "हाई ब्लड प्रेशर (बीपी)", "उच्च रक्तदाब (बीपी)"),
    words: ["blood pressure", "bp", "high bp", "hypertension", "बीपी", "ब्लड प्रेशर", "उच्च रक्तदाब", "रक्तदाब", "raktdab"],
    ingredients: [
      { query: "amlodipine", name: L("Amlodipine", "एम्लोडिपिन", "अम्लोडिपिन"), note: L("relaxes blood vessels", "नसों को ढीला करता है", "रक्तवाहिन्या शिथिल करते") },
      { query: "telmisartan", name: L("Telmisartan", "टेल्मिसार्टन", "टेल्मिसार्टन"), note: L("lowers blood pressure", "ब्लड प्रेशर कम करता है", "रक्तदाब कमी करते") },
    ],
    doctor: L(
      "always: the medicine and dose depend on you. Never start, stop or switch without your doctor.",
      "हमेशा: दवा और खुराक आप पर निर्भर करती है। डॉक्टर के बिना कभी शुरू, बंद या बदलें नहीं।",
      "नेहमी: औषध आणि डोस तुमच्यावर अवलंबून असतो. डॉक्टरांशिवाय कधीही सुरू, बंद किंवा बदलू नका.",
    ),
  },
  {
    id: "cholesterol",
    kind: "doctor",
    name: L("High cholesterol", "हाई कोलेस्ट्रॉल", "उच्च कोलेस्टेरॉल"),
    words: ["cholesterol", "high cholesterol", "lipid", "कोलेस्ट्रॉल", "कोलेस्टेरॉल"],
    ingredients: [
      { query: "atorvastatin", name: L("Atorvastatin", "एटोरवास्टेटिन", "अटोरव्हास्टॅटिन"), note: L("a statin", "एक स्टैटिन", "एक स्टॅटिन") },
      { query: "rosuvastatin", name: L("Rosuvastatin", "रोसुवास्टेटिन", "रोसुव्हास्टॅटिन"), note: L("a statin", "एक स्टैटिन", "एक स्टॅटिन") },
    ],
    doctor: L(
      "always: the medicine and dose depend on your tests. Never start, stop or switch without your doctor.",
      "हमेशा: दवा और खुराक आपकी जाँच पर निर्भर करती है। डॉक्टर के बिना कभी शुरू, बंद या बदलें नहीं।",
      "नेहमी: औषध आणि डोस तुमच्या तपासण्यांवर अवलंबून असतो. डॉक्टरांशिवाय कधीही सुरू, बंद किंवा बदलू नका.",
    ),
  },
  {
    id: "thyroid",
    kind: "doctor",
    name: L("Underactive thyroid", "थायरॉइड (हाइपोथायरॉइडिज़्म)", "थायरॉइड (हायपोथायरॉइडिझम)"),
    words: ["thyroid", "hypothyroid", "hypothyroidism", "थायरॉइड", "थायराइड", "thyroid problem"],
    ingredients: [
      { query: "levothyroxine", name: L("Levothyroxine (thyroxine)", "लेवोथायरॉक्सिन (थायरॉक्सिन)", "लेव्होथायरॉक्सिन (थायरॉक्सिन)"), note: L("replaces thyroid hormone; the dose is exact to the microgram", "थायरॉइड हार्मोन की जगह लेता है; खुराक माइक्रोग्राम तक सटीक", "थायरॉइड हार्मोनची जागा घेते; डोस मायक्रोग्रॅमपर्यंत अचूक") },
    ],
    doctor: L(
      "always: the dose is set from your blood tests. Never change it without your doctor, even between brands.",
      "हमेशा: खुराक आपकी खून की जाँच से तय होती है। डॉक्टर के बिना कभी न बदलें, ब्रांड बदलते समय भी।",
      "नेहमी: डोस तुमच्या रक्त तपासणीवरून ठरतो. डॉक्टरांशिवाय कधीही बदलू नका, ब्रँड बदलतानाही.",
    ),
  },
];

const norm = (s: string) => s.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();

/** Conditions that a search matches, by any of their words or names ("kabz", "कब्ज", "constipation"). */
export function conditionsFor(query: string): Condition[] {
  const q = norm(query);
  if (q.length < 2) return [];
  return CONDITIONS.filter((c) => {
    const words = [...c.words, ...Object.values(c.name)].map(norm);
    // exact word ("bp", "kabz"), or for 4+ letters the start of one ("consti"), or a phrase around it ("bp medicine")
    return words.some((w) => w === q || (q.length >= 4 && (w.startsWith(q) || q.startsWith(w + " ") || q.endsWith(" " + w))));
  });
}

export const conditionById = (id: string) => CONDITIONS.find((c) => c.id === id) ?? null;
