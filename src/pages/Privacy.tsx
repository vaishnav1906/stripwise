// Privacy notice (Digital Personal Data Protection Act, 2023 and its Rules): who runs StripWise, every way personal
// data is touched, the third parties involved, how long anything is kept, the choices people have, and where to
// complain. English, Hindi and Marathi. Keep this in step with the code: it is checked by tests/privacy.test.ts.
import { Link } from "react-router-dom";
import { useLang, useT } from "../lib/i18n";
import type { Lang } from "../lib/i18n";
import { useTitle } from "../lib/useTitle";

const REPO = "https://github.com/vaishnav1906/stripwise";
export const PRIVACY_UPDATED = "2026-12-27";

type L = Record<Lang, string>;
const L = (en: string, hi: string, mr: string): L => ({ en, hi, mr });

const TITLE = L("Privacy notice", "गोपनीयता सूचना", "गोपनीयता सूचना");
const UPDATED = L("Last updated: 27 December 2026", "अंतिम अपडेट: 27 दिसंबर 2026", "शेवटचे अद्यतन: 27 डिसेंबर 2026");

const SECTIONS: { id: string; title: L; body: L[] }[] = [
  {
    id: "who",
    title: L("Who runs StripWise", "StripWise कौन चलाता है", "StripWise कोण चालवते"),
    body: [
      L(
        "StripWise is a free, open-source project made by Vaishnav. It has no accounts, no advertising, no analytics and no tracking, and it earns nothing.",
        "StripWise एक मुफ़्त, ओपन-सोर्स प्रोजेक्ट है, जिसे वैष्णव ने बनाया है। इसमें कोई अकाउंट, विज्ञापन, एनालिटिक्स या ट्रैकिंग नहीं है, और यह कुछ नहीं कमाता।",
        "StripWise हा वैष्णव यांनी बनवलेला मोफत, ओपन-सोर्स प्रकल्प आहे. यात कोणतेही खाते, जाहिरात, ॲनालिटिक्स किंवा ट्रॅकिंग नाही, आणि तो काहीही कमावत नाही.",
      ),
    ],
  },
  {
    id: "device",
    title: L("What is handled on your device", "क्या आपके डिवाइस पर ही होता है", "काय तुमच्या डिव्हाइसवरच होते"),
    body: [
      L(
        "Searches, comparisons and photos of strips are handled in your browser. A photo is read on your device and is never uploaded or saved.",
        "खोज, तुलना और स्ट्रिप की फ़ोटो आपके ब्राउज़र में ही संभाली जाती हैं। फ़ोटो आपके डिवाइस पर पढ़ी जाती है और कभी अपलोड या सेव नहीं होती।",
        "शोध, तुलना आणि स्ट्रिपचे फोटो तुमच्या ब्राउझरमध्येच हाताळले जातात. फोटो तुमच्या डिव्हाइसवर वाचला जातो आणि कधीही अपलोड किंवा सेव्ह होत नाही.",
      ),
      L(
        "What you search for is put in the page's address (for example ?q=dolo), so you can go back or share the page. We ask search engines not to list such pages. Moving around inside the app sends nothing, but when an address like that is opened, reloaded or shared, it reaches our host (Vercel) like any web address, and may appear in its short-lived technical logs.",
        "आप जो खोजते हैं, वह पेज के पते में आ जाता है (जैसे ?q=dolo), ताकि आप वापस जा सकें या पेज शेयर कर सकें। हम सर्च इंजनों से कहते हैं कि ऐसे पेज अपनी सूची में न दिखाएँ। ऐप के अंदर आगे-पीछे जाने से कुछ नहीं भेजा जाता, लेकिन जब ऐसा पता खोला, दोबारा लोड या शेयर किया जाता है, तो वह किसी भी वेब पते की तरह हमारे होस्ट (Vercel) तक पहुँचता है, और उसके कुछ समय तक रखे जाने वाले तकनीकी लॉग में दिख सकता है।",
        "तुम्ही जे शोधता ते पानाच्या पत्त्यात येते (उदा. ?q=dolo), म्हणजे तुम्ही मागे जाऊ शकता किंवा पान शेअर करू शकता. अशी पाने यादीत दाखवू नका, असे आम्ही सर्च इंजिनांना सांगतो. ॲपमध्ये इकडे-तिकडे जाताना काहीही पाठवले जात नाही, पण असा पत्ता उघडला, पुन्हा लोड केला किंवा शेअर केला, की तो कोणत्याही वेब पत्त्याप्रमाणे आमच्या होस्टकडे (Vercel) पोहोचतो, आणि त्याच्या थोड्या काळ ठेवल्या जाणाऱ्या तांत्रिक लॉगमध्ये दिसू शकतो.",
      ),
      L(
        "Saved only in this browser: My medicines, your language, any prices you report, and nearby-pharmacy results for 15 minutes. Clearing your browser data removes them.",
        "केवल इसी ब्राउज़र में सेव: मेरी दवाइयाँ, आपकी भाषा, आपकी बताई कीमतें, और पास की फ़ार्मेसी के नतीजे 15 मिनट के लिए। ब्राउज़र डेटा मिटाने से ये हट जाते हैं।",
        "फक्त याच ब्राउझरमध्ये सेव्ह: माझी औषधे, तुमची भाषा, तुम्ही नोंदवलेल्या किमती, आणि जवळच्या फार्मसीचे निकाल 15 मिनिटांसाठी. ब्राउझर डेटा पुसल्यास ते निघून जातात.",
      ),
    ],
  },
  {
    id: "location",
    title: L("Your location (nearby stores)", "आपकी लोकेशन (पास की दुकानें)", "तुमचे ठिकाण (जवळची दुकाने)"),
    body: [
      L(
        "Only when you tap \"Use my location\", and only after your browser asks you. The position is rounded to about 1 km and sent, with your device's internet address as for any web request, to the public Overpass API server (overpass-api.de), which answers questions about OpenStreetMap's map data, to list pharmacies within 3 km. StripWise does not store it. A PIN code you type is looked up in your browser, in our own Kendra list. It is not put in the page's address: it is kept in this tab's history on your device, so that Back and reload still work. An old link that has a PIN in its address still opens, and then removes it from the address.",
        "केवल जब आप \"मेरी लोकेशन इस्तेमाल करें\" पर टैप करें, और आपका ब्राउज़र आपसे पूछ ले। लोकेशन को लगभग 1 किमी तक गोल करके, किसी भी वेब अनुरोध की तरह आपके डिवाइस के इंटरनेट पते के साथ, सार्वजनिक Overpass API सर्वर (overpass-api.de) को भेजा जाता है, जो OpenStreetMap के नक्शे के डेटा से 3 किमी के भीतर फ़ार्मेसी बताता है। StripWise इसे सेव नहीं करता। आपका लिखा PIN कोड आपके ब्राउज़र में ही हमारी अपनी केंद्र सूची में खोजा जाता है; वह पेज के पते में नहीं डाला जाता: वह आपके डिवाइस पर इसी टैब के इतिहास में रहता है, ताकि वापस जाना और दोबारा लोड करना काम करे। जिस पुराने लिंक के पते में PIN है, वह अब भी खुलता है, और फिर PIN पते से हटा दिया जाता है।",
        "फक्त तुम्ही \"माझे ठिकाण वापरा\" वर टॅप केल्यावर, आणि तुमच्या ब्राउझरने विचारल्यानंतर. ठिकाण सुमारे 1 किमीपर्यंत पूर्णांकित करून, कोणत्याही वेब विनंतीप्रमाणे तुमच्या डिव्हाइसच्या इंटरनेट पत्त्यासह, सार्वजनिक Overpass API सर्व्हरला (overpass-api.de) पाठवले जाते, जो OpenStreetMap च्या नकाशा डेटामधून 3 किमीच्या आतील फार्मसी सांगतो. StripWise ते साठवत नाही. तुम्ही लिहिलेला PIN कोड तुमच्या ब्राउझरमध्येच आमच्या केंद्र यादीत शोधला जातो; तो पानाच्या पत्त्यात टाकला जात नाही: तो तुमच्या डिव्हाइसवर याच टॅबच्या इतिहासात राहतो, म्हणजे मागे जाणे आणि पुन्हा लोड करणे चालते. ज्या जुन्या लिंकच्या पत्त्यात PIN आहे ती अजूनही उघडते, आणि मग PIN पत्त्यातून काढला जातो.",
      ),
    ],
  },
  {
    id: "lookup",
    title: L("Live price lookup", "लाइव कीमत खोज", "थेट किंमत शोध"),
    body: [
      L(
        "When it is switched on and you use it, only the medicine name you typed is sent to our server (hosted by Vercel) and from there to the pharmacy's public page. Our host keeps ordinary technical logs, such as internet addresses, for a short time.",
        "जब यह चालू हो और आप इसका इस्तेमाल करें, तब केवल आपका लिखा दवा का नाम हमारे सर्वर (Vercel पर होस्ट) को और वहाँ से फ़ार्मेसी के सार्वजनिक पेज को भेजा जाता है। हमारा होस्ट इंटरनेट पते जैसे सामान्य तकनीकी लॉग थोड़े समय के लिए रखता है।",
        "हे सुरू असताना तुम्ही वापरल्यास, फक्त तुम्ही लिहिलेले औषधाचे नाव आमच्या सर्व्हरला (Vercel वर होस्ट) आणि तिथून फार्मसीच्या सार्वजनिक पानाला पाठवले जाते. आमचा होस्ट इंटरनेट पत्त्यांसारखे सामान्य तांत्रिक लॉग थोड्या काळासाठी ठेवतो.",
      ),
    ],
  },
  {
    id: "others",
    title: L("Links to other services", "दूसरी सेवाओं के लिंक", "इतर सेवांचे दुवे"),
    body: [
      L(
        "Directions and calls open Google Maps or your phone's dialler, and \"Ask an AI\" or search links open the service you choose. They have their own privacy terms; StripWise sends them nothing itself.",
        "रास्ता और कॉल Google Maps या आपके फ़ोन का डायलर खोलते हैं, और \"AI से पूछें\" या खोज लिंक आपकी चुनी सेवा खोलते हैं। उनकी अपनी गोपनीयता शर्तें हैं; StripWise ख़ुद उन्हें कुछ नहीं भेजता।",
        "मार्ग आणि कॉल Google Maps किंवा तुमच्या फोनचा डायलर उघडतात, आणि \"AI ला विचारा\" किंवा शोध दुवे तुम्ही निवडलेली सेवा उघडतात. त्यांच्या स्वतःच्या गोपनीयता अटी आहेत; StripWise स्वतः त्यांना काहीही पाठवत नाही.",
      ),
    ],
  },
  {
    id: "children",
    title: L("Children", "बच्चे", "मुले"),
    body: [
      L(
        "StripWise is not aimed at children and does not knowingly collect any child's personal data. A parent or guardian should use it on a child's behalf.",
        "StripWise बच्चों के लिए नहीं है और जानबूझकर किसी बच्चे का निजी डेटा नहीं लेता। बच्चे की ओर से माता-पिता या अभिभावक इसका इस्तेमाल करें।",
        "StripWise मुलांसाठी नाही आणि जाणूनबुजून कोणत्याही मुलाचा वैयक्तिक डेटा घेत नाही. मुलाच्या वतीने पालक किंवा संरक्षकांनी ते वापरावे.",
      ),
    ],
  },
  {
    id: "choices",
    title: L("Your choices and questions", "आपके विकल्प और सवाल", "तुमचे पर्याय आणि प्रश्न"),
    body: [
      L(
        "You can use everything except nearby-by-location without sharing any personal data: type a PIN code instead, and clear your browser data at any time. For questions, corrections or complaints, contact us through the project's public issue page (link below); we aim to reply within 15 days. If you are not satisfied, you may complain to the Data Protection Board of India.",
        "लोकेशन से पास की दुकानें छोड़कर, आप बाक़ी सब कुछ बिना कोई निजी डेटा दिए इस्तेमाल कर सकते हैं: इसके बजाय PIN कोड लिखें, और कभी भी ब्राउज़र डेटा मिटाएँ। सवाल, सुधार या शिकायत के लिए प्रोजेक्ट के सार्वजनिक इश्यू पेज (नीचे लिंक) से संपर्क करें; हम 15 दिनों में जवाब देने की कोशिश करते हैं। संतुष्ट न हों, तो आप भारतीय डेटा संरक्षण बोर्ड से शिकायत कर सकते हैं।",
        "ठिकाणानुसार जवळची दुकाने सोडून, तुम्ही बाकी सर्व काही कोणताही वैयक्तिक डेटा न देता वापरू शकता: त्याऐवजी PIN कोड लिहा, आणि कधीही ब्राउझर डेटा पुसा. प्रश्न, दुरुस्ती किंवा तक्रारीसाठी प्रकल्पाच्या सार्वजनिक इश्यू पानावरून (खालील दुवा) संपर्क करा; आम्ही 15 दिवसांत उत्तर देण्याचा प्रयत्न करतो. समाधान न झाल्यास, तुम्ही भारतीय डेटा संरक्षण मंडळाकडे तक्रार करू शकता.",
      ),
    ],
  },
];

export default function Privacy() {
  const lang = useLang();
  const t = useT();
  useTitle(TITLE[lang]);
  return (
    <div className="stack" data-testid="privacy-page">
      <h1>{TITLE[lang]}</h1>
      <p className="small muted">{UPDATED[lang]}</p>
      {SECTIONS.map((s) => (
        <section key={s.id} className="card" id={s.id} data-testid={`privacy-${s.id}`}>
          <h2>{s.title[lang]}</h2>
          {s.body.map((p, i) => <p key={i}>{p[lang]}</p>)}
        </section>
      ))}
      <p>
        <a href={`${REPO}/issues/new`} target="_blank" rel="noopener noreferrer" data-testid="privacy-contact">
          {lang === "hi" ? "सवाल या शिकायत भेजें" : lang === "mr" ? "प्रश्न किंवा तक्रार पाठवा" : "Send a question or complaint"}
        </a>{" "}
        <span className="small muted" data-testid="github-note">{t("common.githubNote")}</span>{" "}
        · <Link to="/about#accessibility">{lang === "hi" ? "सुलभता" : lang === "mr" ? "सुलभता" : "Accessibility"}</Link>
      </p>
    </div>
  );
}
