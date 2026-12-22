/** The verse a signed-out reader is given. Kept out of the screen so tests can read it. */
export type SacredText = {
  label: string;
  icon: string;
  original: string;
  transliteration: string;
  meaning: string;
  source: string;
};

export const GUEST_SHLOKAS: Record<string, SacredText> = {
  hindu: {
    label: "Gita 2.47",
    icon: "📖",
    original: "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥",
    transliteration: "karmaṇy-evādhikāras te mā phaleṣu kadācena\nmā karma-phala-hetur bhūr mā te saṅgo ’stv akarmaṇi",
    meaning: "You have a right to perform your prescribed duties, but you are not entitled to the fruits of your actions. Never consider yourself to be the cause of the results of your activities, nor be attached to inactive duty.",
    source: "Bhagavad Gita",
  },
  sikh: {
    label: "Guru Nanak",
    icon: "📖",
    original: "ੴ सतिनामु करता पुरखु निरभउ निरवैरु\nअकाल मूरति अजूनी सैभं गुर प्रसादि ॥",
    transliteration: "ik-ōankār satinām karatā purakh nirabhau niravair\nakāl mūrat ajūnī saibhan gur prasād",
    meaning: "There is only one God, His name is Truth. He is the Creator, without fear, without enmity. He is immortal, unborn, self-existent, realized by the Guru's grace.",
    source: "Guru Granth Sahib",
  },
  buddhist: {
    label: "Dhammapada 1",
    icon: "📖",
    original: "मनोपुब्बङ्गमा धम्मा मनोसेट्ठा मनोमया।\nमनसा चे पदुट्ठेन भासति वा करोति वा।\nततो नं दुक्खमन्वेति चक्कं व वहतो पदं॥",
    transliteration: "manopubbaṅgamā dhammā manoseṭṭhā manomayā\nmanasā ce paduṭṭhena bhāsati vā karoti vā\ntato naṁ dukkhamanveti cakkaṁ va vahato padaṁ",
    meaning: "All that we are is the result of what we have thought: it is founded on our thoughts, it is made up of our thoughts. If a man speaks or acts with an evil thought, pain follows him, as the wheel follows the foot of the ox that draws the carriage.",
    source: "Dhammapada (tr. F. Max Müller)",
  },
  jain: {
    label: "Namokar Mantra",
    icon: "📖",
    original: "णमो अरिहंताणं णमो सिद्धाणं णमो आयरियाणं।\nणमो उवज्झायाणं णमो लोए सव्वसाहूणं॥",
    transliteration: "ṇamō arihantāṇaṁ ṇamō siddhāṇaṁ ṇamō āyariyāṇaṁ\nṇamō uvajjhāyāṇaṁ ṇamō lōē savvasāhūṇaṁ",
    meaning: "Obeisance to the Arihants, Obeisance to the Siddhas, Obeisance to the Acharyas. Obeisance to the Upadhyayas, Obeisance to all the Sadhus in the world.",
    source: "Sacred Mantra",
  },
};
