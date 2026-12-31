import type Feather from '@expo/vector-icons/Feather';

import type { GuideStepCopy } from '@/lib/guideCopy';

// What each first-visit guide says, in order. A step names the control it points at (lib/guideTargets.ts: the screen
// attaches `guideTarget(key)` to that control) and carries one short sentence about what the control does. Each
// sentence was checked against the screen or the code behind it; none states scripture, a ritual rule or a date
// (AGENTS.md section 3). Hindi is written for every step; Punjabi is left to fall back to English until a native speaker
// has reviewed it (section 27).
//
// The tab names (My Progress, Paths, Explore, Feed, Events, People, Nearby, Sacred Yatras, Passport) stay in English
// inside the Hindi sentences because the tabs themselves are English on screen.

export type GuideIcon = keyof typeof Feather.glyphMap;

export type GuideStepDefinition = {
  /** The name the control was given with guideTarget(). */
  target: string;
  icon: GuideIcon;
  copy: GuideStepCopy;
  scrollIntoView?: boolean;
  floating?: boolean;
  /** Not always on screen; the guide skips the step when the control never appears (GuideTour). */
  optional?: boolean;
  /** Scroll the screen to the top first, where the bottom menu is unfolded (GuideTour). */
  scrollToTop?: boolean;
};

/** The five steps added to the end of Home's guide, after its four hero controls. */
export const HOME_EXTRA_STEPS: GuideStepDefinition[] = [
  {
    target: 'home.sacredDays',
    icon: 'calendar',
    scrollIntoView: true,
    copy: {
      en: { title: 'Sacred days ahead', body: 'Swipe through the festivals and vrats of the next 15 days. Tap a card to learn more.' },
      hi: { title: 'आने वाले पवित्र दिन', body: 'अगले 15 दिनों के पर्व और व्रत देखने के लिए स्वाइप करें। विवरण के लिए किसी कार्ड पर टैप करें।' },
    },
  },
  {
    target: 'home.dharmVeer',
    icon: 'shield',
    scrollIntoView: true,
    copy: {
      en: { title: "Today's Dharm Veer", body: 'A different hero of dharmic courage each day. Tap to read their story.' },
      hi: { title: 'आज के धर्मवीर', body: 'हर दिन धार्मिक साहस के एक नए नायक की कथा। पढ़ने के लिए टैप करें।' },
    },
  },
  {
    target: 'home.quiz',
    icon: 'help-circle',
    scrollIntoView: true,
    optional: true,
    copy: {
      en: { title: 'Daily quiz', body: 'One question a day from your tradition. Tap the card to play.' },
      hi: { title: 'दैनिक प्रश्नोत्तरी', body: 'हर दिन आपकी परंपरा से एक प्रश्न। खेलने के लिए कार्ड पर टैप करें।' },
    },
  },
  {
    target: 'home.dharmaMitra',
    icon: 'message-circle',
    floating: true,
    copy: {
      en: { title: 'Dharma Mitra', body: 'Ask about dharma, scripture and daily practice. Tap the scroll to chat, or drag it where you like.' },
      hi: { title: 'धर्म मित्र', body: 'धर्म, शास्त्र और दैनिक साधना के बारे में पूछें। बात करने के लिए स्क्रॉल पर टैप करें, या उसे जहाँ चाहें खींचकर ले जाएँ।' },
    },
  },
  {
    target: 'nav',
    icon: 'grid',
    floating: true,
    optional: true,
    scrollToTop: true,
    copy: {
      en: {
        title: 'Your menu',
        body: 'Home, Japa, Kutumb, Pathshala and Mandali are one tap away. Away from Home it folds into one button; tap it to open the menu.',
      },
      hi: {
        title: 'आपका मेनू',
        body: 'होम, जप, कुटुम्ब, पाठशाला और मंडली यहाँ से एक टैप में खुलते हैं। होम से बाहर यह एक बटन में सिमट जाता है; मेनू खोलने के लिए उस पर टैप करें।',
      },
    },
  },
];

export type ScreenGuideKey = 'japa' | 'pathshala' | 'mandali' | 'bhakti' | 'tirtha';

export const SCREEN_GUIDES: Record<ScreenGuideKey, GuideStepDefinition[]> = {
  japa: [
    {
      target: 'japa.mantra',
      icon: 'book-open',
      copy: {
        en: { title: 'Your mantra', body: 'Your mantra, mala, target and streak are shown here. One round is a mala of 108 beads.' },
        hi: { title: 'आपका मंत्र', body: 'आपका मंत्र, माला, लक्ष्य और स्ट्रीक यहाँ दिखते हैं। एक चक्र 108 मनकों की एक माला है।' },
      },
    },
    {
      target: 'japa.target',
      icon: 'target',
      scrollIntoView: true,
      copy: {
        en: { title: 'Choose your rounds', body: 'Pick 1, 3, 5 or 11 rounds, or enter your own from 1 to 108.' },
        hi: { title: 'चक्र चुनें', body: '1, 3, 5 या 11 चक्र चुनें, या 1 से 108 के बीच अपनी संख्या लिखें।' },
      },
    },
    {
      target: 'japa.options',
      icon: 'sliders',
      scrollIntoView: true,
      copy: {
        en: { title: 'Mala and sound', body: 'Change your mala, or play an ambient sound while you chant.' },
        hi: { title: 'माला और ध्वनि', body: 'अपनी माला बदलें, या जप के समय परिवेश की ध्वनि चलाएँ।' },
      },
    },
    {
      target: 'japa.begin',
      icon: 'play',
      scrollIntoView: true,
      copy: {
        en: { title: 'Begin Japa', body: 'Tap here when you are ready to start counting.' },
        hi: { title: 'जप आरंभ करें', body: 'गिनती शुरू करने के लिए तैयार हों तो यहाँ टैप करें।' },
      },
    },
  ],
  pathshala: [
    {
      target: 'pathshala.verse',
      icon: 'book-open',
      copy: {
        en: { title: "Today's verse", body: 'A verse for each day. Tap the share button to send it to someone.' },
        hi: { title: 'आज का श्लोक', body: 'हर दिन के लिए एक श्लोक। उसे किसी को भेजने के लिए शेयर बटन दबाएँ।' },
      },
    },
    {
      target: 'pathshala.tabs',
      icon: 'layers',
      copy: {
        en: {
          title: 'Three views',
          body: 'My Progress follows the paths you joined, Paths lists learning paths sorted by your tradition and level, and Explore opens your saved verses, insights and beginner paths.',
        },
        hi: {
          title: 'तीन दृश्य',
          body: 'My Progress आपके चुने पथ दिखाता है, Paths आपकी परंपरा और स्तर के अनुसार अध्ययन-पथ दिखाता है, और Explore में सहेजे श्लोक, अंतर्दृष्टि और आरंभिक पथ खुलते हैं।',
        },
      },
    },
    {
      target: 'pathshala.saved',
      icon: 'bookmark',
      copy: {
        en: { title: 'Saved verses', body: 'Tap the bookmark to open the verses you have saved.' },
        hi: { title: 'सहेजे श्लोक', body: 'सहेजे हुए श्लोक खोलने के लिए बुकमार्क पर टैप करें।' },
      },
    },
  ],
  mandali: [
    {
      target: 'mandali.composer',
      icon: 'edit-3',
      copy: {
        en: { title: 'Share with your Mandali', body: 'Write a post for the people in your Mandali.' },
        hi: { title: 'अपनी मंडली से साझा करें', body: 'अपनी मंडली के लोगों के लिए पोस्ट लिखें।' },
      },
    },
    {
      target: 'mandali.tabs',
      icon: 'layout',
      copy: {
        en: { title: 'Feed, Events and People', body: 'Feed holds the posts, Events lists gatherings, and People shows who is in your Mandali.' },
        hi: { title: 'फ़ीड, इवेंट और लोग', body: 'Feed में पोस्ट, Events में आयोजन, और People में आपकी मंडली के सदस्य दिखते हैं।' },
      },
    },
    {
      target: 'mandali.requests',
      icon: 'user-plus',
      optional: true,
      copy: {
        en: { title: 'Connection requests', body: 'When a fellow seeker asks to connect, the request appears here.' },
        hi: { title: 'कनेक्शन अनुरोध', body: 'जब कोई साथी साधक जुड़ना चाहता है, उसका अनुरोध यहाँ दिखता है।' },
      },
    },
  ],
  bhakti: [
    {
      target: 'bhakti.insights',
      icon: 'bar-chart-2',
      copy: {
        en: { title: 'Your devotion insights', body: 'See your shloka streak, mantras chanted and practice by day.' },
        hi: { title: 'आपकी भक्ति अंतर्दृष्टि', body: 'अपनी श्लोक स्ट्रीक, किए गए मंत्र-जप और दिन के अनुसार अभ्यास देखें।' },
      },
    },
    {
      target: 'bhakti.explore',
      icon: 'compass',
      copy: {
        en: { title: 'Explore', body: 'Each card opens a section: tales, hymns, Japa Mala, Dharm Veer, Vrat and more.' },
        hi: { title: 'खोजें', body: 'हर कार्ड एक अनुभाग खोलता है: कथाएँ, स्तोत्र, जप माला, धर्मवीर, व्रत और बहुत कुछ।' },
      },
    },
    {
      target: 'bhakti.continue',
      icon: 'list',
      scrollIntoView: true,
      copy: {
        en: { title: 'Continue your practice', body: "Quick links to today's verse, the Panchang and your daily practices." },
        hi: { title: 'अपना अभ्यास जारी रखें', body: 'आज के श्लोक, पंचांग और अपने दैनिक अभ्यासों के लिंक।' },
      },
    },
  ],
  tirtha: [
    {
      target: 'tirtha.liveDarshan',
      icon: 'radio',
      copy: {
        en: { title: 'Live Darshan', body: 'Watch sacred places live, on YouTube.' },
        hi: { title: 'लाइव दर्शन', body: 'पवित्र स्थलों को यूट्यूब पर सीधे देखें।' },
      },
    },
    {
      target: 'tirtha.tabs',
      icon: 'layers',
      copy: {
        en: {
          title: 'Three views',
          body: 'Nearby finds sacred places around you, Sacred Yatras lists pilgrimage routes, and Passport keeps your saved places and visits.',
        },
        hi: {
          title: 'तीन दृश्य',
          body: 'Nearby आपके पास के पवित्र स्थल खोजता है, Sacred Yatras तीर्थ-यात्राओं के मार्ग दिखाता है, और Passport में आपके सहेजे स्थान और यात्राएँ रहती हैं।',
        },
      },
    },
    {
      target: 'tirtha.search',
      icon: 'search',
      copy: {
        en: { title: 'Find a place', body: 'Search a city or country, or tap the arrow to use your current location.' },
        hi: { title: 'स्थान खोजें', body: 'शहर या देश खोजें, या अपनी वर्तमान स्थिति के लिए तीर पर टैप करें।' },
      },
    },
    {
      target: 'tirtha.filters',
      icon: 'filter',
      copy: {
        en: { title: 'Distance and tradition', body: 'Choose 10, 25 or 50 km, and filter by Hindu, Sikh, Buddhist or Jain places.' },
        hi: { title: 'दूरी और परंपरा', body: '10, 25 या 50 किमी चुनें, और हिन्दू, सिख, बौद्ध या जैन स्थलों के अनुसार छाँटें।' },
      },
    },
  ],
};
