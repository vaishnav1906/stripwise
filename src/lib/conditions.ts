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

/**
 * Conditions on the Schedule of the Drugs and Magic Remedies (Objectionable Advertisements) Act, 1954 (diabetes, high or
 * low blood pressure, fevers in general, heart diseases, goitre, ulcers of the gastro-intestinal tract, disorders of the
 * eye, brain and nervous system ...), plus long-term prescription-only conditions. Publishing anything that puts a
 * medicine forward for these is an offence, so their pages list NO medicines and link to no prices: they give "see a
 * doctor" advice and say how to compare the price of a medicine already prescribed, by its name. Asthma and
 * dizziness are included to be safe. A lawyer should confirm the list and the approach.
 */
export const RESTRICTED = new Set(["fever", "diabetes", "blood-pressure", "cholesterol", "thyroid", "asthma", "migraine", "mouth-ulcer", "dry-eyes", "dizziness"]);
export const isRestricted = (c: { id: string }) => RESTRICTED.has(c.id);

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
    words: ["acidity", "acid", "heartburn", "gastric", "gas acidity", "reflux", "gerd", "एसिडिटी", "सीने में जलन", "seene mein jalan", "pitt", "पित्त", "आम्लपित्त", "khatte dakar"],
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
    ingredients: [], // no medicines listed: see RESTRICTED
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
      { query: "paracetamol", name: L("Paracetamol", "पैरासिटामोल", "पॅरासिटामॉल"), note: L("for pain; gentle on the stomach", "दर्द के लिए; पेट पर हल्का", "वेदनेसाठी; पोटाला सौम्य") },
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
    words: ["sprain", "muscle pain", "back pain", "neck pain", "twisted ankle", "moch", "मोच", "kamar dard", "कमर दर्द", "मुरगळा", "स्नायूदुखी", "pith dukhi"],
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
      { query: "albendazole", name: L("Albendazole", "एल्बेंडाज़ोल", "अल्बेंडाझोल"), note: L("a deworming medicine for common intestinal worms", "आँत के आम कीड़ों की दवा", "आतड्यातील सामान्य जंतांचे औषध") },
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
    ingredients: [], // no medicines listed: see RESTRICTED
    doctor: L(
      "an ulcer lasts more than 2–3 weeks, keeps coming back, or is painless and hard: those need checking.",
      "छाला 2–3 हफ़्ते से ज़्यादा रहे, बार-बार हो, या दर्द रहित और सख़्त हो: इनकी जाँच ज़रूरी है।",
      "व्रण 2–3 आठवड्यांपेक्षा जास्त राहिला, पुन्हा पुन्हा होत असेल, किंवा वेदनारहित आणि कडक असेल: त्यांची तपासणी गरजेची आहे.",
    ),
  },
  {
    id: "stomach-cramps",
    kind: "everyday",
    name: L("Stomach cramps", "पेट में मरोड़", "पोटात मुरडा"),
    words: ["stomach cramps", "stomach pain", "abdominal pain", "colic", "cramps", "pet dard", "pet me dard", "marod", "पेट दर्द", "मरोड़", "पोटदुखी", "मुरडा", "pot dukhi"],
    ingredients: [
      { query: "dicyclomine", name: L("Dicyclomine", "डाइसाइक्लोमीन", "डायसायक्लोमीन"), note: L("relaxes the gut for cramping pain", "मरोड़ वाले दर्द में आँत को ढीला करता है", "मुरड्याच्या वेदनेत आतडे शिथिल करते") },
      { query: "drotaverine", name: L("Drotaverine", "ड्रोटावेरिन", "ड्रोटाव्हेरिन"), note: L("relaxes the gut for cramping pain", "मरोड़ वाले दर्द में आँत को ढीला करता है", "मुरड्याच्या वेदनेत आतडे शिथिल करते") },
      { query: "hyoscine", name: L("Hyoscine butylbromide", "हायोसीन ब्यूटाइलब्रोमाइड", "हायोसीन ब्युटिलब्रोमाइड"), note: L("relaxes the gut for cramping pain", "मरोड़ वाले दर्द में आँत को ढीला करता है", "मुरड्याच्या वेदनेत आतडे शिथिल करते") },
    ],
    doctor: L(
      "the pain is severe or constant, is low on the right side, comes with fever, vomiting or blood, you are pregnant, or it keeps coming back.",
      "दर्द तेज़ या लगातार हो, दाईं ओर नीचे हो, बुख़ार, उल्टी या खून के साथ हो, आप गर्भवती हों, या बार-बार लौटे।",
      "वेदना तीव्र किंवा सतत असेल, उजव्या बाजूला खाली असेल, ताप, उलटी किंवा रक्तासोबत असेल, तुम्ही गर्भवती असाल, किंवा पुन्हा पुन्हा होत असेल.",
    ),
  },
  {
    id: "gas",
    kind: "everyday",
    name: L("Gas and bloating", "गैस और पेट फूलना", "गॅस आणि पोट फुगणे"),
    words: ["gas", "bloating", "flatulence", "wind", "gas problem", "pet phoolna", "pet fulna", "गैस", "पेट फूलना", "गॅस", "पोट फुगणे", "afara", "अफारा"],
    ingredients: [
      { query: "simethicone", name: L("Simethicone (with an antacid)", "सिमेथिकोन (एंटासिड के साथ)", "सिमेथिकोन (अँटासिडसोबत)"), note: L("breaks up gas bubbles", "गैस के बुलबुले तोड़ता है", "गॅसचे बुडबुडे फोडते") },
    ],
    doctor: L(
      "bloating lasts weeks, comes with weight loss, vomiting, blood in the stool or a change in bowel habits.",
      "पेट फूलना हफ़्तों तक रहे, वज़न घटे, उल्टी हो, मल में खून हो या शौच की आदत बदले।",
      "पोट फुगणे आठवडे राहिले, वजन घटले, उलटी, मलात रक्त किंवा शौचाच्या सवयीत बदल झाला.",
    ),
  },
  {
    id: "dehydration",
    kind: "everyday",
    name: L("Dehydration and heat", "पानी की कमी और लू", "पाणी कमी होणे आणि उष्माघात"),
    words: ["dehydration", "heat stroke", "heat exhaustion", "sunstroke", "loo", "loo lagna", "लू", "पानी की कमी", "उष्माघात", "डिहायड्रेशन", "weakness in heat"],
    ingredients: [
      { query: "oral rehydration salts", name: L("ORS (oral rehydration salts)", "ओआरएस (घोल)", "ओआरएस (द्रावण)"), note: L("replaces lost water and salts", "शरीर का खोया पानी और नमक लौटाता है", "शरीरातून गेलेले पाणी आणि क्षार भरून काढते") },
    ],
    doctor: L(
      "there is confusion, fainting, very high body temperature, no urine for many hours, or the person can't drink: heat stroke is an emergency, call 108.",
      "भ्रम हो, बेहोशी हो, शरीर बहुत गर्म हो, कई घंटों से पेशाब न आए, या व्यक्ति पी न पाए: लू लगना आपात स्थिति है, 108 पर कॉल करें।",
      "गोंधळ, बेशुद्धी, शरीर खूप गरम, अनेक तास लघवी नाही, किंवा व्यक्ती पिऊ शकत नसेल: उष्माघात ही आणीबाणी आहे, 108 वर कॉल करा.",
    ),
  },
  {
    id: "acne",
    kind: "everyday",
    name: L("Acne (pimples)", "मुँहासे", "मुरुमे (पुटकुळ्या)"),
    words: ["acne", "pimples", "pimple", "muhase", "muhaase", "मुँहासे", "मुहांसे", "मुरुमे", "पुटकुळ्या", "breakouts"],
    ingredients: [
      { query: "benzoyl peroxide", name: L("Benzoyl peroxide gel", "बेंज़ॉयल पेरॉक्साइड जेल", "बेंझॉइल पेरॉक्साइड जेल"), note: L("applied thinly on the spots; can dry the skin", "दानों पर पतला लगाएँ; त्वचा सूख सकती है", "पुटकुळ्यांवर पातळ लावा; त्वचा कोरडी होऊ शकते") },
      { query: "adapalene", name: L("Adapalene gel", "एडापेलीन जेल", "ॲडापलीन जेल"), note: L("applied at night; not in pregnancy", "रात में लगाएँ; गर्भावस्था में नहीं", "रात्री लावा; गर्भारपणात नाही") },
    ],
    doctor: L(
      "there are deep painful lumps, scarring, or no improvement after 2–3 months of regular use.",
      "गहरी दर्द वाली गाँठें हों, निशान पड़ें, या 2–3 महीने नियमित इस्तेमाल के बाद भी सुधार न हो।",
      "खोल वेदनादायक गाठी असतील, व्रण पडत असतील, किंवा 2–3 महिने नियमित वापरानंतरही सुधारणा नसेल.",
    ),
  },
  {
    id: "dandruff",
    kind: "everyday",
    name: L("Dandruff", "रूसी", "कोंडा"),
    words: ["dandruff", "itchy scalp", "flaky scalp", "roosi", "rusi", "रूसी", "कोंडा", "konda", "seborrhoea"],
    ingredients: [
      { query: "ketoconazole", name: L("Ketoconazole lotion or shampoo", "कीटोकोनाज़ोल लोशन या शैम्पू", "किटोकोनाझोल लोशन किंवा शॅम्पू"), note: L("an antifungal for the scalp", "सिर की त्वचा के लिए फंगसरोधी", "डोक्याच्या त्वचेसाठी बुरशीविरोधी") },
      { query: "selenium sulphide", name: L("Selenium sulphide shampoo", "सेलेनियम सल्फ़ाइड शैम्पू", "सेलेनियम सल्फाइड शॅम्पू"), note: L("reduces flaking", "पपड़ी कम करता है", "खपल्या कमी करते") },
    ],
    doctor: L(
      "the scalp is red, swollen, oozing or losing hair in patches, or it doesn't improve in a month.",
      "सिर की त्वचा लाल, सूजी, रिसती हो या जगह-जगह बाल झड़ें, या एक महीने में सुधार न हो।",
      "डोक्याची त्वचा लाल, सुजलेली, पाझरणारी असेल किंवा ठिकठिकाणी केस गळत असतील, किंवा एका महिन्यात सुधारणा नसेल.",
    ),
  },
  {
    id: "scabies-lice",
    kind: "everyday",
    name: L("Scabies and head lice", "खुजली वाली खारिश और जूँ", "खरूज आणि उवा"),
    words: ["scabies", "lice", "head lice", "khaj", "kharish", "joon", "jooein", "जूँ", "जुएँ", "खारिश", "खरूज", "उवा", "uva"],
    ingredients: [
      { query: "permethrin", name: L("Permethrin cream", "परमेथ्रिन क्रीम", "पर्मेथ्रिन क्रीम"), note: L("for scabies; everyone at home is usually treated together", "खारिश के लिए; आमतौर पर घर के सभी लोगों का साथ में इलाज", "खरजेसाठी; सहसा घरातील सर्वांवर एकत्र उपचार") },
    ],
    doctor: L(
      "it is for a baby, during pregnancy or breastfeeding, the skin is infected, or itching continues 2–4 weeks after treatment.",
      "बच्चे के लिए हो, गर्भावस्था या स्तनपान में हो, त्वचा में संक्रमण हो, या इलाज के 2–4 हफ़्ते बाद भी खुजली रहे।",
      "बाळासाठी असेल, गर्भारपणात किंवा स्तनपान करताना असेल, त्वचेला संसर्ग झाला असेल, किंवा उपचारानंतर 2–4 आठवडे खाज राहिली.",
    ),
  },
  {
    id: "cuts-wounds",
    kind: "everyday",
    name: L("Cuts and small wounds", "कटना और छोटे घाव", "कापणे आणि लहान जखमा"),
    words: ["cut", "cuts", "wound", "wounds", "scrape", "chot", "ghav", "घाव", "चोट", "जखम", "jakham", "kat gaya"],
    ingredients: [
      { query: "povidone iodine", name: L("Povidone iodine ointment", "पोविडोन आयोडीन मरहम", "पोव्हिडोन आयोडीन मलम"), note: L("an antiseptic for small cuts", "छोटे कटों के लिए एंटीसेप्टिक", "लहान जखमांसाठी जंतुनाशक") },
      { query: "mupirocin", name: L("Mupirocin ointment", "म्यूपिरोसिन मरहम", "म्युपिरोसिन मलम"), note: L("an antibiotic ointment, on a doctor's advice", "एंटीबायोटिक मरहम, डॉक्टर की सलाह पर", "प्रतिजैविक मलम, डॉक्टरांच्या सल्ल्याने") },
    ],
    doctor: L(
      "the cut is deep or gaping, won't stop bleeding, is from an animal bite (rabies risk: go the same day), is dirty or from rusty metal (tetanus), or becomes red, hot and swollen.",
      "कट गहरा या खुला हो, खून न रुके, जानवर के काटने से हो (रेबीज़ का ख़तरा: उसी दिन जाएँ), गंदा हो या जंग लगे लोहे से हो (टिटनेस), या लाल, गर्म और सूजा हो जाए।",
      "जखम खोल किंवा उघडी असेल, रक्त थांबत नसेल, प्राण्याच्या चाव्यामुळे असेल (रेबीजचा धोका: त्याच दिवशी जा), घाण किंवा गंजलेल्या लोखंडामुळे असेल (धनुर्वात), किंवा लाल, गरम आणि सुजली.",
    ),
  },
  {
    id: "skin-itch",
    kind: "everyday",
    name: L("Skin rash and itching", "त्वचा पर दाने और खुजली", "त्वचेवर पुरळ आणि खाज"),
    words: ["rash", "skin rash", "itchy skin", "prickly heat", "ghamoriyan", "ghamori", "घमौरी", "dane", "दाने", "पुरळ", "ghamola", "घामोळ्या"],
    ingredients: [
      { query: "calamine", name: L("Calamine lotion", "कैलामाइन लोशन", "कॅलामाइन लोशन"), note: L("soothes itching and prickly heat", "खुजली और घमौरी में आराम", "खाज आणि घामोळ्यांमध्ये आराम") },
      { query: "cetirizine", name: L("Cetirizine", "सेटिरिज़िन", "सेटिरिझिन"), note: L("an antihistamine for itching; can cause drowsiness", "खुजली के लिए एंटीहिस्टामिन; नींद ला सकता है", "खाजेसाठी अँटिहिस्टामिन; झोप येऊ शकते") },
    ],
    doctor: L(
      "the rash spreads fast, comes with fever, blisters, or sores in the mouth or eyes, or the face or lips swell (go to a hospital at once).",
      "दाने तेज़ी से फैलें, बुख़ार, फफोले, या मुँह या आँखों में घाव हों, या चेहरा या होंठ सूजें (तुरंत अस्पताल जाएँ)।",
      "पुरळ झपाट्याने पसरले, ताप, फोड, किंवा तोंडात किंवा डोळ्यांत जखमा असतील, किंवा चेहरा किंवा ओठ सुजले (लगेच रुग्णालयात जा).",
    ),
  },
  {
    id: "dry-eyes",
    kind: "everyday",
    name: L("Dry or tired eyes", "सूखी या थकी आँखें", "कोरडे किंवा थकलेले डोळे"),
    words: ["dry eyes", "tired eyes", "eye strain", "burning eyes", "aankh", "aankhon mein jalan", "आँखों में जलन", "सूखी आँखें", "डोळे", "डोळ्यांची जळजळ"],
    ingredients: [], // no medicines listed: see RESTRICTED
    doctor: L(
      "the eye is red and painful, vision changes, there is discharge, light hurts, or something hit or got into the eye.",
      "आँख लाल और दर्द वाली हो, नज़र बदले, कीचड़ आए, रोशनी चुभे, या आँख में चोट लगी हो या कुछ चला गया हो।",
      "डोळा लाल आणि दुखरा असेल, दृष्टी बदलली, चिपड येत असेल, प्रकाश सहन होत नसेल, किंवा डोळ्याला मार लागला किंवा काही गेले.",
    ),
  },
  {
    id: "dizziness",
    kind: "everyday",
    name: L("Dizziness and motion sickness", "चक्कर और सफ़र में जी मिचलाना", "चक्कर आणि प्रवासात मळमळ"),
    words: ["dizziness", "dizzy", "vertigo", "motion sickness", "travel sickness", "car sickness", "chakkar", "चक्कर", "safar mein ulti", "प्रवासात मळमळ"],
    ingredients: [], // no medicines listed: see RESTRICTED
    doctor: L(
      "dizziness is sudden and comes with weakness, numbness, slurred speech, a bad headache or chest pain (call 108 at once), or you faint, or it keeps coming back.",
      "चक्कर अचानक आए और कमज़ोरी, सुन्नपन, लड़खड़ाती बोली, तेज़ सिरदर्द या सीने में दर्द के साथ हो (तुरंत 108 पर कॉल करें), या बेहोशी हो, या बार-बार हो।",
      "चक्कर अचानक येऊन अशक्तपणा, बधिरपणा, अडखळते बोलणे, तीव्र डोकेदुखी किंवा छातीत दुखण्यासोबत असेल (लगेच 108 वर कॉल करा), किंवा बेशुद्ध पडलात, किंवा पुन्हा पुन्हा होत असेल.",
    ),
  },
  {
    id: "vitamin-b12",
    kind: "everyday",
    name: L("Low vitamin B12", "विटामिन B12 की कमी", "व्हिटॅमिन B12 ची कमतरता"),
    words: ["vitamin b12", "b12", "b 12", "low b12", "विटामिन बी12", "बी12", "व्हिटॅमिन बी12"],
    ingredients: [
      { query: "methylcobalamin", name: L("Methylcobalamin (vitamin B12)", "मिथाइलकोबालामिन (विटामिन B12)", "मिथाइलकोबालामिन (व्हिटॅमिन B12)"), note: L("a form of vitamin B12", "विटामिन B12 का एक रूप", "व्हिटॅमिन B12 चे एक रूप") },
    ],
    doctor: L(
      "first, for a blood test: tiredness, tingling and numbness have many causes.",
      "पहले, खून की जाँच के लिए: थकान, झनझनाहट और सुन्नपन के कई कारण होते हैं।",
      "आधी रक्त तपासणीसाठी: थकवा, मुंग्या येणे आणि बधिरपणाची अनेक कारणे असतात.",
    ),
  },
  {
    id: "quit-smoking",
    kind: "everyday",
    name: L("Quitting smoking", "धूम्रपान छोड़ना", "धूम्रपान सोडणे"),
    words: ["quit smoking", "stop smoking", "smoking", "cigarette", "nicotine", "tobacco", "बीड़ी", "सिगरेट", "धूम्रपान", "तंबाखू", "tambaku", "gutkha"],
    ingredients: [
      { query: "nicotine", name: L("Nicotine replacement", "निकोटीन रिप्लेसमेंट", "निकोटीन रिप्लेसमेंट"), note: L("eases cravings while you stop", "छोड़ते समय तलब कम करता है", "सोडताना तल्लफ कमी करते") },
    ],
    doctor: L(
      "you have heart disease, are pregnant, or want more help: India's free quitline is 1800-112-356.",
      "आपको दिल की बीमारी हो, आप गर्भवती हों, या और मदद चाहिए: भारत की मुफ़्त क्विटलाइन 1800-112-356 है।",
      "तुम्हाला हृदयविकार असेल, तुम्ही गर्भवती असाल, किंवा अधिक मदत हवी असेल: भारताची मोफत क्विटलाइन 1800-112-356 आहे.",
    ),
  },
  {
    id: "cold-sores",
    kind: "everyday",
    name: L("Cold sores (fever blisters)", "होंठ पर छाले (फीवर ब्लिस्टर)", "ओठांवरील फोड (ताप फोड)"),
    words: ["cold sore", "cold sores", "fever blister", "herpes lip", "lip blister", "होंठ पर छाले", "ओठांवर फोड"],
    ingredients: [
      { query: "acyclovir", name: L("Acyclovir", "एसाइक्लोविर", "ॲसायक्लोव्हिर"), note: L("an antiviral, best started early", "एंटीवायरल, जल्दी शुरू करना बेहतर", "विषाणूविरोधी, लवकर सुरू करणे चांगले") },
    ],
    doctor: L(
      "sores are near the eye, widespread, very frequent, or you have a weak immune system.",
      "छाले आँख के पास हों, बहुत फैले हों, बार-बार हों, या आपकी रोग-प्रतिरोधक क्षमता कमज़ोर हो।",
      "फोड डोळ्याजवळ असतील, खूप पसरलेले असतील, वारंवार होत असतील, किंवा तुमची रोगप्रतिकारशक्ती कमकुवत असेल.",
    ),
  },
  // ---------------------------------------------------------------- long-term: prescription only
  {
    id: "diabetes",
    kind: "doctor",
    name: L("Diabetes (high blood sugar)", "डायबिटीज़ (शुगर)", "मधुमेह (साखर)"),
    words: ["diabetes", "sugar", "blood sugar", "madhumeh", "शुगर", "डायबिटीज", "डायबिटीज़", "मधुमेह", "साखर", "sakhar"],
    ingredients: [], // no medicines listed: see RESTRICTED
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
    ingredients: [], // no medicines listed: see RESTRICTED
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
    ingredients: [], // no medicines listed: see RESTRICTED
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
    ingredients: [], // no medicines listed: see RESTRICTED
    doctor: L(
      "always: the dose is set from your blood tests. Never change it without your doctor, even between brands.",
      "हमेशा: खुराक आपकी खून की जाँच से तय होती है। डॉक्टर के बिना कभी न बदलें, ब्रांड बदलते समय भी।",
      "नेहमी: डोस तुमच्या रक्त तपासणीवरून ठरतो. डॉक्टरांशिवाय कधीही बदलू नका, ब्रँड बदलतानाही.",
    ),
  },
  {
    id: "asthma",
    kind: "doctor",
    name: L("Asthma and breathing trouble", "दमा और साँस की तकलीफ़", "दमा आणि श्वासाचा त्रास"),
    words: ["asthma", "wheezing", "breathlessness", "inhaler", "dama", "saans", "सांस", "साँस फूलना", "दमा", "श्वास", "dham"],
    ingredients: [], // no medicines listed: see RESTRICTED
    doctor: L(
      "always, for the right inhalers. If breathing is very hard, lips turn blue, or the reliever isn't helping: call 108 at once.",
      "हमेशा, सही इनहेलर के लिए। अगर साँस लेना बहुत कठिन हो, होंठ नीले पड़ें, या तुरंत आराम वाला इनहेलर काम न करे: तुरंत 108 पर कॉल करें।",
      "नेहमी, योग्य इनहेलरसाठी. श्वास घेणे खूप कठीण झाले, ओठ निळे पडले, किंवा तात्काळ आराम देणारा इनहेलर काम करत नसेल: लगेच 108 वर कॉल करा.",
    ),
  },
  {
    id: "migraine",
    kind: "doctor",
    name: L("Migraine", "माइग्रेन", "मायग्रेन"),
    words: ["migraine", "migrane", "माइग्रेन", "मायग्रेन", "adhasisi", "आधासीसी", "one side headache"],
    ingredients: [], // no medicines listed: see RESTRICTED
    doctor: L(
      "always, to confirm it is migraine. Call 108 for a sudden \"worst ever\" headache, or one with weakness, confusion or a stiff neck.",
      "हमेशा, यह पक्का करने के लिए कि यह माइग्रेन है। अचानक \"अब तक का सबसे बुरा\" सिरदर्द हो, या कमज़ोरी, भ्रम या गर्दन अकड़ने के साथ हो, तो 108 पर कॉल करें।",
      "नेहमी, हा मायग्रेनच आहे याची खात्री करण्यासाठी. अचानक \"आजवरची सर्वात वाईट\" डोकेदुखी, किंवा अशक्तपणा, गोंधळ किंवा मान ताठ होण्यासोबत असेल तर 108 वर कॉल करा.",
    ),
  },
];

// \p{M} keeps Devanagari vowel signs and the virama: without them "कब्ज" (constipation) and other words collapse
// into the same letters and match the wrong condition
const norm = (s: string) => s.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();

/** Conditions that a search matches, by any of their words or names ("kabz", "कब्ज", "constipation"). */
export function conditionsFor(query: string): Condition[] {
  const q = norm(query);
  if (q.length < 2) return [];
  return CONDITIONS.filter((c) => {
    const words = [...c.words, ...Object.values(c.name)].map(norm);
    // exact word ("bp", "kabz"), or for 4+ letters a word being typed ("consti", but not a whole word inside a phrase:
    // "fever" must not open "fever blister"), or a phrase around it ("bp medicine")
    const typing = (w: string) => w.startsWith(q) && !w.startsWith(q + " ");
    return words.some((w) => w === q || (q.length >= 4 && (typing(w) || q.startsWith(w + " ") || q.endsWith(" " + w))));
  });
}

export const conditionById = (id: string) => CONDITIONS.find((c) => c.id === id) ?? null;
