import type { L, OccasionPage } from './content';
import { OCCASION_SLUGS, type OccasionWithPage } from './routes';

/**
 * Landing pages for wedding functions, celebrations, festivals and trips (added Nov 2026).
 * Festivals and holidays can be a greeting to forward or a party invitation; every claim must hold
 * in the product (greeting mode drops venue and RSVP; blessings follow the occasion's faith).
 */

type Spec = Omit<OccasionPage, 'type' | 'slug' | 'faq'> & { faq: Array<{ q: L; a: L }> };
const make = (type: OccasionWithPage, p: Spec): OccasionPage => ({ type, slug: OCCASION_SLUGS[type], ...p });

/** "an Onam", "a Holi". */
const an = (name: string) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
/** Hindi nouns change before "की": नया साल → नए साल की. */
const oblique = (name: string) => name.replace('नया साल', 'नए साल');

/** Shared answer on festival pages: greeting or party invitation. */
const greetingFaq = (name: L): { q: L; a: L } => ({
  q: { en: `Can I send ${an(name.en)} greeting instead of an invitation?`, hi: `क्या निमंत्रण की जगह ${oblique(name.hi)} की शुभकामना भेज सकते हैं?` },
  a: {
    en: `Yes. Pick “Greeting card” and you get ${an(name.en)} wish signed by your family, with no venue or RSVP, ready to forward on WhatsApp as an image or a short video. Pick “Party invitation” to add a date, venue and replies.`,
    hi: `हाँ। “शुभकामना कार्ड” चुनिए — आपके परिवार की ओर से ${oblique(name.hi)} की शुभकामना, बिना जगह या RSVP के, WhatsApp पर इमेज या छोटे वीडियो के रूप में भेजने को तैयार। तारीख़, जगह और जवाब जोड़ने के लिए “पार्टी निमंत्रण” चुनिए।`,
  },
});

/** Shared answer on wedding-function pages. */
const functionFaq = (name: L): { q: L; a: L } => ({
  q: { en: `Can the ${name.en} be part of the full wedding invitation?`, hi: `क्या ${name.hi} पूरी शादी के निमंत्रण में जुड़ सकती है?` },
  a: {
    en: `Yes. Make a separate ${name.en} card for close family, or add it as one function of your wedding invitation: the website then lists it in the schedule with its own time, venue and RSVP.`,
    hi: `हाँ। क़रीबी परिवार के लिए ${name.hi} का अलग कार्ड बनाइए, या इसे शादी के निमंत्रण में एक कार्यक्रम की तरह जोड़िए — वेबसाइट पर यह अपने समय, जगह और RSVP के साथ कार्यक्रम सूची में दिखेगा।`,
  },
});

const n = (en: string, hi: string): L => ({ en, hi });

const HALDI = n('Haldi', 'हल्दी');
const MEHENDI = n('Mehendi', 'मेहंदी');
const SANGEET = n('Sangeet', 'संगीत');
const RING = n('Ring ceremony', 'रिंग सेरेमनी');
const ROKA = n('Roka', 'रोका');
const TILAK = n('Tilak', 'तिलक');
const COCKTAIL = n('Cocktail party', 'कॉकटेल पार्टी');
const DIWALI = n('Diwali', 'दिवाली');
const HOLI = n('Holi', 'होली');
const XMAS = n('Christmas', 'क्रिसमस');
const NEWYEAR = n('New Year', 'नया साल');
const RAKHI = n('Raksha Bandhan', 'रक्षा बंधन');
const BHAIDOOJ = n('Bhai Dooj', 'भाई दूज');
const EID = n('Eid', 'ईद');
const NAVRATRI = n('Navratri', 'नवरात्रि');
const GANESH = n('Ganesh Chaturthi', 'गणेश चतुर्थी');
const LOHRI = n('Lohri', 'लोहड़ी');
const SANKRANTI = n('Makar Sankranti', 'मकर संक्रांति');
const ONAM = n('Onam', 'ओणम');
const DURGA = n('Durga Puja', 'दुर्गा पूजा');
const KARVA = n('Karva Chauth', 'करवा चौथ');
const JANMASHTAMI = n('Janmashtami', 'जन्माष्टमी');
const GURPURAB = n('Gurpurab', 'गुरपुरब');

export const MORE_OCCASION_PAGES: OccasionPage[] = [
  // ---------------------------------------------------------------- wedding functions
  make('haldi', {
    name: HALDI,
    title: 'Haldi Ceremony Invitation Card & Video Maker',
    description: 'Make a haldi ceremony invitation card, WhatsApp video and RSVP page in yellow and marigold designs. Hindi, English and 10 more languages. Preview free.',
    h1: n('Haldi ceremony invitations', 'हल्दी की रस्म के निमंत्रण'),
    intro: n(
      'Sunny marigold and turmeric designs for the haldi: a card for the family group, a short WhatsApp video and a page with the time, venue map and dress code.',
      'हल्दी के लिए गेंदे और हल्दी जैसे खिले रंगों के डिज़ाइन: परिवार के ग्रुप के लिए कार्ड, छोटा WhatsApp वीडियो और समय, जगह के नक्शे व ड्रेस कोड वाला पेज।',
    ),
    faq: [
      functionFaq(HALDI),
      {
        q: n('Can I add a dress code like “wear yellow”?', 'क्या “पीले कपड़े पहनें” जैसा ड्रेस कोड लिख सकते हैं?'),
        a: n('Yes. Each function has a dress code field; fill it in for the haldi and guests see it on the invitation website.', 'हाँ। हर कार्यक्रम में ड्रेस कोड का खाना है; हल्दी के लिए भरिए, मेहमान इसे निमंत्रण वेबसाइट पर देखेंगे।'),
      },
    ],
    related: ['mehendi', 'sangeet', 'wedding', 'ring-ceremony'],
  }),
  make('mehendi', {
    name: MEHENDI,
    title: 'Mehndi Invitation Card & Video Maker (Mehendi)',
    description: 'Create a mehndi ceremony invitation with henna-green designs: a card, a WhatsApp video and an RSVP page with the venue map. 12 Indian languages. Preview free.',
    h1: n('Mehndi ceremony invitations', 'मेहंदी की रस्म के निमंत्रण'),
    intro: n(
      'Henna, paisley and garden designs for the mehndi night. Write the details once and get a card, a video for WhatsApp and a page guests reply on.',
      'मेहंदी की रात के लिए मेहंदी, कैरी और बाग़ वाले डिज़ाइन। जानकारी एक बार लिखिए और पाइए कार्ड, WhatsApp वीडियो और एक पेज जहाँ मेहमान जवाब दें।',
    ),
    faq: [
      functionFaq(MEHENDI),
      {
        q: n('Is it spelt mehndi or mehendi?', 'मेहंदी को अंग्रेज़ी में कैसे लिखें?'),
        a: n('Both are used. Search finds the designs either way, and you can write it however your family does on the card.', 'दोनों तरह (mehndi / mehendi) लिखा जाता है। खोज दोनों से डिज़ाइन ढूँढ लेती है, और कार्ड पर आप अपने परिवार के तरीके से लिख सकते हैं।'),
      },
    ],
    related: ['haldi', 'sangeet', 'wedding', 'bachelorette'],
  }),
  make('sangeet', {
    name: SANGEET,
    title: 'Sangeet Night Invitation Card & Video Maker',
    description: 'Make a sangeet night invitation card, an animated WhatsApp video with music and an RSVP page. Bollywood-bright designs in 12 Indian languages. Preview free.',
    h1: n('Sangeet night invitations', 'संगीत संध्या के निमंत्रण'),
    intro: n(
      'Disco lights, dhol and dance-floor designs for the sangeet: a card, a music video for WhatsApp and a page with the venue and replies.',
      'संगीत के लिए डिस्को लाइट, ढोल और डांस फ़्लोर वाले डिज़ाइन: कार्ड, WhatsApp के लिए म्यूज़िक वीडियो और जगह व जवाब वाला पेज।',
    ),
    faq: [
      functionFaq(SANGEET),
      {
        q: n('Can the video play a song?', 'क्या वीडियो में गाना बज सकता है?'),
        a: n('Yes. Pick a track from the music library for the video and the invitation website.', 'हाँ। वीडियो और निमंत्रण वेबसाइट के लिए संगीत लाइब्रेरी से कोई धुन चुनिए।'),
      },
    ],
    related: ['mehendi', 'haldi', 'cocktail', 'wedding'],
  }),
  make('ring-ceremony', {
    name: RING,
    title: 'Ring Ceremony Invitation Card & Video Maker',
    description: 'Create a ring ceremony invitation card, a WhatsApp video and an RSVP page in elegant designs. Write in Hindi, English or 10 more Indian languages. Preview free.',
    h1: n('Ring ceremony invitations', 'रिंग सेरेमनी के निमंत्रण'),
    intro: n(
      'Rings, florals and soft golds for the ring exchange: a card, a short video and a page where family say who is coming.',
      'अंगूठी की रस्म के लिए अंगूठियाँ, फूल और हल्का सुनहरा: कार्ड, छोटा वीडियो और एक पेज जहाँ परिवार बताए कि कौन आ रहा है।',
    ),
    faq: [
      functionFaq(RING),
      {
        q: n('Is a ring ceremony the same as an engagement?', 'क्या रिंग सेरेमनी और सगाई एक ही हैं?'),
        a: n('Often, yes. Pick whichever name your family uses; both have their own designs and wording.', 'अक्सर हाँ। आपका परिवार जो नाम कहता है वही चुनिए; दोनों के अपने डिज़ाइन और शब्द हैं।'),
      },
    ],
    related: ['engagement', 'roka', 'wedding', 'sangeet'],
  }),
  make('roka', {
    name: ROKA,
    title: 'Roka Ceremony Invitation Card & Video Maker',
    description: 'Make a roka ceremony invitation card, WhatsApp video and RSVP page with family-first wording in Hindi, Punjabi, English and more. Preview every design free.',
    h1: n('Roka ceremony invitations', 'रोका समारोह के निमंत्रण'),
    intro: n(
      'Announce the roka to both families with a warm card, a short video for WhatsApp and a page with the time and place.',
      'दोनों परिवारों को रोके की ख़बर दीजिए — प्यारा कार्ड, WhatsApp के लिए छोटा वीडियो और समय व जगह वाला पेज।',
    ),
    faq: [functionFaq(ROKA)],
    related: ['engagement', 'ring-ceremony', 'tilak', 'wedding'],
  }),
  make('tilak', {
    name: TILAK,
    title: 'Tilak Ceremony Invitation Card Maker',
    description: 'Create a tilak ceremony invitation card, WhatsApp video and RSVP page in traditional designs with Hindi wording. 12 Indian languages. Preview every design free.',
    h1: n('Tilak ceremony invitations', 'तिलक समारोह के निमंत्रण'),
    intro: n(
      'Traditional designs for the tilak: a card that opens with a blessing, a short video and a page with the venue on a map.',
      'तिलक के लिए पारंपरिक डिज़ाइन: मंगल वचन से शुरू होने वाला कार्ड, छोटा वीडियो और नक्शे पर जगह वाला पेज।',
    ),
    faq: [functionFaq(TILAK)],
    related: ['roka', 'haldi', 'wedding', 'engagement'],
  }),
  make('cocktail', {
    name: COCKTAIL,
    title: 'Cocktail Party Invitation Card & Video Maker',
    description: 'Make a wedding cocktail party invitation: a chic card, a WhatsApp video and an RSVP page with the venue map. English, Hindi and 10 more languages. Preview free.',
    h1: n('Cocktail party invitations', 'कॉकटेल पार्टी के निमंत्रण'),
    intro: n(
      'Champagne, gold and night-sky designs for the cocktail evening, with a card, a video and a page that tracks replies.',
      'कॉकटेल शाम के लिए शैम्पेन, सुनहरे और रात के आसमान वाले डिज़ाइन — कार्ड, वीडियो और जवाब गिनने वाला पेज।',
    ),
    faq: [functionFaq(COCKTAIL)],
    related: ['sangeet', 'reception', 'bachelorette', 'wedding'],
  }),
  make('bachelorette', {
    name: n('Bachelorette', 'बैचलरेट पार्टी'),
    title: 'Bachelorette Party Invitation Maker',
    description: 'Create a bachelorette or bride-to-be party invitation card, a fun WhatsApp video and an RSVP page. Playful designs, free to preview, in 12 languages.',
    h1: n('Bachelorette party invitations', 'बैचलरेट पार्टी के निमंत्रण'),
    intro: n(
      'Playful designs for the bride’s squad: a card, a short video for the group chat and a page with the plan and replies.',
      'दुल्हन की टोली के लिए मज़ेदार डिज़ाइन: कार्ड, ग्रुप चैट के लिए छोटा वीडियो और प्लान व जवाब वाला पेज।',
    ),
    faq: [
      {
        q: n('Can I keep the plan a surprise for the bride?', 'क्या दुल्हन से प्लान छुपाकर रख सकते हैं?'),
        a: n('Yes. Only people you send the link to can open the page, so share it in the squad’s group and not with the bride.', 'हाँ। पेज सिर्फ़ वही खोल सकते हैं जिन्हें आप लिंक भेजें — इसे टोली के ग्रुप में भेजिए, दुल्हन को नहीं।'),
      },
    ],
    related: ['mehendi', 'cocktail', 'sangeet', 'wedding'],
  }),

  // ---------------------------------------------------------------- celebrations
  make('first-birthday', {
    name: n('First birthday', 'पहला जन्मदिन'),
    title: 'First Birthday Invitation Card & Video Maker',
    description: 'Make a 1st birthday invitation card with your baby’s photo, a WhatsApp video and an RSVP page. Cute themes in Hindi, English and more. Preview free.',
    h1: n('First birthday invitations', 'पहले जन्मदिन के निमंत्रण'),
    intro: n(
      'Balloons, cakes and storybook designs for the big first birthday, with your baby’s photo on the card, video and website.',
      'पहले जन्मदिन के लिए गुब्बारे, केक और कहानी वाले डिज़ाइन — कार्ड, वीडियो और वेबसाइट पर आपके बच्चे की फ़ोटो के साथ।',
    ),
    faq: [
      {
        q: n('Can I add my baby’s photos?', 'क्या बच्चे की फ़ोटो लगा सकते हैं?'),
        a: n('Yes. Add a photo to the card and more to the website gallery; the video uses them too.', 'हाँ। कार्ड पर एक फ़ोटो और वेबसाइट गैलरी में और फ़ोटो लगाइए; वीडियो में भी वे आती हैं।'),
      },
    ],
    related: ['birthday', 'naming-ceremony', 'mundan', 'annaprashan'],
  }),
  make('milestone-birthday', {
    name: n('Milestone birthday', 'ख़ास जन्मदिन'),
    title: '50th & 60th Birthday Invitation Maker',
    description: 'Create a 50th, 60th or 75th birthday invitation card, WhatsApp video and RSVP page in elegant designs. Hindi, English and 10 more languages. Preview free.',
    h1: n('50th, 60th and 75th birthday invitations', '50वें, 60वें और 75वें जन्मदिन के निमंत्रण'),
    intro: n(
      'Graceful gold and floral designs for a parent’s or grandparent’s milestone birthday, with photos through the years on the website.',
      'माता-पिता या दादा-दादी के ख़ास जन्मदिन के लिए सुनहरे और फूलों वाले डिज़ाइन — वेबसाइट पर बरसों की फ़ोटो के साथ।',
    ),
    faq: [
      {
        q: n('Can children invite on behalf of their parents?', 'क्या बच्चे माता-पिता की ओर से बुला सकते हैं?'),
        a: n('Yes. Put the children or grandchildren as the hosts and the wording invites guests on their behalf.', 'हाँ। बच्चों या पोते-पोतियों को आमंत्रित करने वाले लिखिए, शब्द उनकी ओर से बुलाएँगे।'),
      },
    ],
    related: ['birthday', 'anniversary', 'retirement', 'reunion'],
  }),
  make('kitty-party', {
    name: n('Kitty party', 'किटी पार्टी'),
    title: 'Kitty Party Invitation Card & Theme Maker',
    description: 'Make a kitty party invitation card with a theme, a WhatsApp video and an RSVP page in Hindi or English. Bright designs for every month’s host. Preview free.',
    h1: n('Kitty party invitations', 'किटी पार्टी के निमंत्रण'),
    intro: n(
      'Themed designs for this month’s kitty: a card with the theme and dress code, a video for the group and a page with replies.',
      'इस महीने की किटी के लिए थीम वाले डिज़ाइन: थीम और ड्रेस कोड वाला कार्ड, ग्रुप के लिए वीडियो और जवाब वाला पेज।',
    ),
    faq: [
      {
        q: n('Can I add the theme and dress code?', 'क्या थीम और ड्रेस कोड लिख सकते हैं?'),
        a: n('Yes. Write the theme in the wording and fill in the dress code; guests see both on the invitation page.', 'हाँ। थीम शब्दों में लिखिए और ड्रेस कोड भरिए; मेहमान दोनों निमंत्रण पेज पर देखेंगे।'),
      },
    ],
    related: ['birthday', 'reunion', 'new-year', 'karva-chauth'],
  }),
  make('graduation', {
    name: n('Graduation', 'ग्रेजुएशन'),
    title: 'Graduation Party Invitation Card Maker',
    description: 'Create a graduation or convocation party invitation card, a WhatsApp video and an RSVP page with the graduate’s photo. 12 languages, free to preview.',
    h1: n('Graduation party invitations', 'ग्रेजुएशन पार्टी के निमंत्रण'),
    intro: n('Caps, confetti and clean designs to celebrate the graduate, with photos and the venue on a map.', 'ग्रेजुएट के जश्न के लिए टोपी, कॉन्फ़ेटी और साफ़ डिज़ाइन — फ़ोटो और नक्शे पर जगह के साथ।'),
    faq: [],
    related: ['farewell', 'birthday', 'reunion', 'corporate'],
  }),
  make('farewell', {
    name: n('Farewell', 'विदाई'),
    title: 'Farewell Party Invitation Card Maker',
    description: 'Make a farewell party invitation card, WhatsApp video and RSVP page for a colleague, teacher or friend. English, Hindi and 10 more languages. Preview free.',
    h1: n('Farewell party invitations', 'विदाई पार्टी के निमंत्रण'),
    intro: n('Say goodbye in style: a card, a short video and a page where everyone can reply and leave a wish.', 'शानदार विदाई: कार्ड, छोटा वीडियो और एक पेज जहाँ सब जवाब दें और शुभकामना लिखें।'),
    faq: [],
    related: ['retirement', 'graduation', 'corporate', 'reunion'],
  }),
  make('reunion', {
    name: n('Reunion', 'रीयूनियन'),
    title: 'Reunion & Get-Together Invitation Maker',
    description: 'Create a school, college or family reunion invitation card, WhatsApp video and RSVP page with a headcount. 12 languages. Preview every design free.',
    h1: n('Reunion and get-together invitations', 'रीयूनियन और गेट-टुगेदर के निमंत्रण'),
    intro: n('Bring the batch or the family back together with a card, a video for the group and a page that counts who is coming.', 'बैच या परिवार को फिर से इकट्ठा कीजिए — कार्ड, ग्रुप के लिए वीडियो और आने वालों की गिनती वाला पेज।'),
    faq: [],
    related: ['group-trip', 'milestone-birthday', 'kitty-party', 'farewell'],
  }),
  make('satyanarayan-katha', {
    name: n('Satyanarayan Katha', 'सत्यनारायण कथा'),
    title: 'Satyanarayan Katha Invitation Card Maker',
    description: 'Make a Satyanarayan Katha or puja invitation card in Hindi, a WhatsApp video and a page with the address on a map. Devotional designs. Preview free.',
    h1: n('Satyanarayan Katha invitations', 'सत्यनारायण कथा के निमंत्रण'),
    intro: n(
      'Devotional designs for the katha at home: a card with a blessing, a short video and a page with the time, address and prasad timing.',
      'घर पर कथा के लिए भक्तिमय डिज़ाइन: मंगल वचन वाला कार्ड, छोटा वीडियो और समय, पता और प्रसाद के समय वाला पेज।',
    ),
    faq: [
      {
        q: n('Can the card be fully in Hindi?', 'क्या कार्ड पूरा हिंदी में हो सकता है?'),
        a: n('Yes. Pick Hindi and the wording, blessing and dates are written in Devanagari.', 'हाँ। हिंदी चुनिए, शब्द, मंगल वचन और तारीख़ें देवनागरी में लिखी जाएँगी।'),
      },
    ],
    related: ['puja', 'griha-pravesh', 'jagran', 'bhandara'],
  }),

  // ---------------------------------------------------------------- festivals
  make('diwali', {
    name: DIWALI,
    title: 'Diwali Greeting Card & Party Invitation Maker',
    description: 'Make a Happy Diwali greeting card or video from your family, or a Diwali party invitation with RSVP. Diya and rangoli designs in 12 languages. Free to try.',
    h1: n('Diwali greeting cards and party invitations', 'दिवाली शुभकामना कार्ड और पार्टी निमंत्रण'),
    intro: n(
      'Diyas, lanterns and rangoli: send a Diwali wish signed by your family as an image or video, or invite friends to your Diwali party or Lakshmi puja.',
      'दीये, कंदील और रंगोली: अपने परिवार की ओर से दिवाली की शुभकामना इमेज या वीडियो में भेजिए, या दोस्तों को दिवाली पार्टी या लक्ष्मी पूजा पर बुलाइए।',
    ),
    faq: [
      greetingFaq(DIWALI),
      {
        q: n('Are Diwali greetings free?', 'क्या दिवाली शुभकामना मुफ़्त है?'),
        a: n('Yes. Festival greeting cards are free to make and share.', 'हाँ। त्योहार के शुभकामना कार्ड बनाना और भेजना मुफ़्त है।'),
      },
    ],
    related: ['bhai-dooj', 'puja', 'new-year', 'karva-chauth'],
  }),
  make('holi', {
    name: HOLI,
    title: 'Holi Greeting Card & Holi Party Invitation',
    description: 'Create a Happy Holi greeting card or video for family and friends, or a Holi party invitation with venue and RSVP. Colourful designs, free greetings.',
    h1: n('Holi greetings and Holi party invitations', 'होली की शुभकामनाएँ और होली पार्टी निमंत्रण'),
    intro: n('Gulal bursts and pichkaris: forward a Holi wish from your family, or invite everyone to play colours at your Holi milan.', 'गुलाल और पिचकारी: परिवार की ओर से होली की शुभकामना भेजिए, या सबको अपने होली मिलन पर रंग खेलने बुलाइए।'),
    faq: [greetingFaq(HOLI)],
    related: ['diwali', 'new-year', 'lohri', 'kitty-party'],
  }),
  make('christmas', {
    name: XMAS,
    title: 'Christmas Card & Christmas Party Invitation',
    description: 'Make a Merry Christmas greeting card or video from your family, or a Christmas party invitation with RSVP. Tree, star and snow designs. Free greetings.',
    h1: n('Christmas cards and party invitations', 'क्रिसमस कार्ड और पार्टी निमंत्रण'),
    intro: n('Trees, stars and snowflakes: send a Christmas wish from your family, or invite friends to Christmas dinner or a carol evening.', 'पेड़, तारे और बर्फ़: परिवार की ओर से क्रिसमस की शुभकामना भेजिए, या दोस्तों को क्रिसमस डिनर या कैरल शाम पर बुलाइए।'),
    faq: [greetingFaq(XMAS)],
    related: ['new-year', 'christian-wedding', 'holiday-greeting', 'diwali'],
  }),
  make('new-year', {
    name: NEWYEAR,
    title: 'New Year Greeting Card & NYE Party Invitation',
    description: 'Create a Happy New Year greeting card or video, or a New Year’s Eve party invitation with RSVP and venue map. Fireworks and gold designs. Free greetings.',
    h1: n('New Year greetings and party invitations', 'नए साल की शुभकामनाएँ और पार्टी निमंत्रण'),
    intro: n('Fireworks and champagne gold: wish everyone a happy new year from your family, or invite them to count down with you.', 'आतिशबाज़ी और सुनहरी चमक: परिवार की ओर से नए साल की शुभकामना भेजिए, या सबको साथ में काउंटडाउन के लिए बुलाइए।'),
    faq: [greetingFaq(NEWYEAR)],
    related: ['christmas', 'diwali', 'holiday-greeting', 'kitty-party'],
  }),
  make('raksha-bandhan', {
    name: RAKHI,
    title: 'Raksha Bandhan Greeting Card & Rakhi Wishes',
    description: 'Make a Happy Raksha Bandhan greeting card or video for your brother or sister, or a rakhi get-together invitation. Rakhi and thali designs. Free greetings.',
    h1: n('Raksha Bandhan greeting cards', 'रक्षा बंधन शुभकामना कार्ड'),
    intro: n('Rakhis, thalis and warm colours: send a rakhi wish to a brother or sister far away, or invite the family over for the day.', 'राखी, थाली और गर्म रंग: दूर बैठे भाई या बहन को राखी की शुभकामना भेजिए, या परिवार को घर पर बुलाइए।'),
    faq: [greetingFaq(RAKHI)],
    related: ['bhai-dooj', 'janmashtami', 'diwali', 'birthday'],
  }),
  make('bhai-dooj', {
    name: BHAIDOOJ,
    title: 'Bhai Dooj Greeting Card & Wishes Maker',
    description: 'Create a Happy Bhai Dooj greeting card or video for your brother, or invite family for tilak and lunch. Thali and diya designs in 12 languages. Free greetings.',
    h1: n('Bhai Dooj greeting cards', 'भाई दूज शुभकामना कार्ड'),
    intro: n('Tilak, thali and diyas: send Bhai Dooj wishes across the miles, or invite your brothers home for tilak.', 'तिलक, थाली और दीये: दूर से भाई दूज की शुभकामना भेजिए, या भाइयों को तिलक के लिए घर बुलाइए।'),
    faq: [greetingFaq(BHAIDOOJ)],
    related: ['diwali', 'raksha-bandhan', 'karva-chauth', 'puja'],
  }),
  make('eid', {
    name: EID,
    title: 'Eid Mubarak Card & Eid Dawat Invitation',
    description: 'Make an Eid Mubarak greeting card or video from your family, or an Eid dawat or iftar invitation with RSVP. Crescent and lantern designs. Free greetings.',
    h1: n('Eid Mubarak cards and Eid dawat invitations', 'ईद मुबारक कार्ड और ईद दावत निमंत्रण'),
    intro: n('Crescents, lanterns and arches: send Eid Mubarak from your family, or invite friends to your Eid dawat or an iftar evening.', 'चाँद, कंदील और मेहराब: परिवार की ओर से ईद मुबारक भेजिए, या दोस्तों को ईद की दावत या इफ़्तार पर बुलाइए।'),
    faq: [
      greetingFaq(EID),
      {
        q: n('Does it use Islamic wording?', 'क्या इसमें इस्लामी शब्द होते हैं?'),
        a: n('Yes. Eid cards use Eid Mubarak wording and never show Hindu sacred marks, whatever design you pick.', 'हाँ। ईद के कार्ड में ईद मुबारक के शब्द होते हैं और कोई भी डिज़ाइन चुनें, हिन्दू धार्मिक चिह्न नहीं आते।'),
      },
    ],
    related: ['nikah', 'new-year', 'holiday-greeting', 'reunion'],
  }),
  make('navratri', {
    name: NAVRATRI,
    title: 'Navratri Wishes & Garba Night Invitation',
    description: 'Make a Happy Navratri greeting card or video, or a garba and dandiya night invitation with RSVP and venue map. Vibrant designs in 12 languages. Free greetings.',
    h1: n('Navratri greetings and garba night invitations', 'नवरात्रि शुभकामनाएँ और गरबा नाइट निमंत्रण'),
    intro: n('Dandiya sticks, mirrorwork and Maa Durga’s colours: wish everyone a happy Navratri, or invite them to your garba night.', 'डांडिया, शीशे का काम और माँ दुर्गा के रंग: सबको नवरात्रि की शुभकामना दीजिए, या अपनी गरबा नाइट पर बुलाइए।'),
    faq: [greetingFaq(NAVRATRI)],
    related: ['durga-puja', 'jagran', 'diwali', 'ganesh-chaturthi'],
  }),
  make('ganesh-chaturthi', {
    name: GANESH,
    title: 'Ganesh Chaturthi Wishes & Ganpati Invitation',
    description: 'Create a Ganesh Chaturthi greeting card or video, or a Ganpati darshan and aarti invitation with the address on a map. Devotional designs. Free greetings.',
    h1: n('Ganesh Chaturthi greetings and Ganpati invitations', 'गणेश चतुर्थी शुभकामनाएँ और गणपति निमंत्रण'),
    intro: n('Invite friends home for Ganpati darshan and aarti, or forward Ganesh Chaturthi wishes from your family.', 'दोस्तों को घर पर गणपति दर्शन और आरती के लिए बुलाइए, या परिवार की ओर से गणेश चतुर्थी की शुभकामना भेजिए।'),
    faq: [greetingFaq(GANESH)],
    related: ['puja', 'navratri', 'griha-pravesh', 'diwali'],
  }),
  make('lohri', {
    name: LOHRI,
    title: 'Lohri Wishes & Lohri Party Invitation Maker',
    description: 'Make a Happy Lohri greeting card or video, or a Lohri bonfire party invitation with RSVP. Bonfire and Punjabi designs in 12 languages. Free greetings.',
    h1: n('Lohri greetings and Lohri party invitations', 'लोहड़ी शुभकामनाएँ और लोहड़ी पार्टी निमंत्रण'),
    intro: n('Bonfires, rewri and bhangra: wish everyone a happy Lohri, or invite them round the fire, including a baby’s or newlyweds’ first Lohri.', 'अलाव, रेवड़ी और भांगड़ा: सबको लोहड़ी की शुभकामना दीजिए, या अलाव पर बुलाइए — बच्चे या नए जोड़े की पहली लोहड़ी भी।'),
    faq: [greetingFaq(LOHRI)],
    related: ['sankranti', 'anand-karaj', 'holi', 'new-year'],
  }),
  make('sankranti', {
    name: SANKRANTI,
    title: 'Makar Sankranti & Pongal Greeting Card Maker',
    description: 'Create a Makar Sankranti, Pongal or Uttarayan greeting card or video, or a kite-flying get-together invitation. Kite and pongal pot designs. Free greetings.',
    h1: n('Makar Sankranti and Pongal greetings', 'मकर संक्रांति और पोंगल शुभकामनाएँ'),
    intro: n('Kites, sugarcane and the pongal pot: send harvest-festival wishes, or invite friends for a terrace kite day.', 'पतंग, गन्ना और पोंगल का बर्तन: फ़सल के त्योहार की शुभकामना भेजिए, या दोस्तों को छत पर पतंग के दिन बुलाइए।'),
    faq: [greetingFaq(SANKRANTI)],
    related: ['lohri', 'onam', 'new-year', 'puja'],
  }),
  make('onam', {
    name: ONAM,
    title: 'Onam Greeting Card & Onam Sadhya Invitation',
    description: 'Make a Happy Onam greeting card or video in Malayalam or English, or an Onam sadhya invitation with RSVP. Pookalam designs. Free greetings.',
    h1: n('Onam greetings and sadhya invitations', 'ओणम शुभकामनाएँ और सद्या निमंत्रण'),
    intro: n('Pookalam flowers and kasavu gold: send Onam wishes in Malayalam, or invite family for the sadhya.', 'पूक्कलम के फूल और कसावु सुनहरा: मलयालम में ओणम की शुभकामना भेजिए, या परिवार को सद्या पर बुलाइए।'),
    faq: [greetingFaq(ONAM)],
    related: ['sankranti', 'diwali', 'puja', 'holiday-greeting'],
  }),
  make('durga-puja', {
    name: DURGA,
    title: 'Durga Puja Greeting Card & Pujo Invitation',
    description: 'Create a Shubho Bijoya or Durga Puja greeting card or video in Bengali or English, or a pandal and bhog invitation. Dhak and shankh designs. Free greetings.',
    h1: n('Durga Puja greetings and pujo invitations', 'दुर्गा पूजा शुभकामनाएँ और पूजो निमंत्रण'),
    intro: n('Dhak, shankh and red-white borders: send pujo wishes in Bengali, or invite friends for the anjali and bhog.', 'ढाक, शंख और लाल-सफ़ेद किनारे: बंगाली में पूजो की शुभकामना भेजिए, या दोस्तों को अंजलि और भोग पर बुलाइए।'),
    faq: [greetingFaq(DURGA)],
    related: ['navratri', 'jagran', 'diwali', 'puja'],
  }),
  make('karva-chauth', {
    name: KARVA,
    title: 'Karva Chauth Wishes & Puja Invitation Maker',
    description: 'Make a Karva Chauth greeting card or video, or a Karva Chauth puja and get-together invitation with time and venue. Moon and thali designs. Free greetings.',
    h1: n('Karva Chauth greetings and puja invitations', 'करवा चौथ शुभकामनाएँ और पूजा निमंत्रण'),
    intro: n('The moon, the sieve and the thali: send Karva Chauth wishes, or invite the ladies for the evening katha.', 'चाँद, छलनी और थाली: करवा चौथ की शुभकामना भेजिए, या सखियों को शाम की कथा पर बुलाइए।'),
    faq: [greetingFaq(KARVA)],
    related: ['diwali', 'kitty-party', 'anniversary', 'puja'],
  }),
  make('janmashtami', {
    name: JANMASHTAMI,
    title: 'Janmashtami Wishes & Celebration Invitation',
    description: 'Create a Happy Janmashtami greeting card or video, or a Krishna Janmashtami celebration and bhajan invitation. Flute and peacock designs. Free greetings.',
    h1: n('Janmashtami greetings and invitations', 'जन्माष्टमी शुभकामनाएँ और निमंत्रण'),
    intro: n('Flutes, peacock feathers and makhan: wish everyone a happy Janmashtami, or invite them for the midnight celebration.', 'बाँसुरी, मोरपंख और माखन: सबको जन्माष्टमी की शुभकामना दीजिए, या आधी रात के उत्सव पर बुलाइए।'),
    faq: [greetingFaq(JANMASHTAMI)],
    related: ['jagran', 'puja', 'raksha-bandhan', 'ganesh-chaturthi'],
  }),
  make('gurpurab', {
    name: GURPURAB,
    title: 'Gurpurab Wishes & Path Invitation Card Maker',
    description: 'Make a Gurpurab or Guru Nanak Jayanti greeting card or video in Punjabi, or a path and langar invitation with the address. Sikh designs. Free greetings.',
    h1: n('Gurpurab greetings and path invitations', 'गुरपुरब शुभकामनाएँ और पाठ निमंत्रण'),
    intro: n('Send Gurpurab wishes in Punjabi or English, or invite the sangat for the path, kirtan and langar.', 'पंजाबी या अंग्रेज़ी में गुरपुरब की शुभकामना भेजिए, या संगत को पाठ, कीर्तन और लंगर के लिए बुलाइए।'),
    faq: [
      greetingFaq(GURPURAB),
      {
        q: n('Does it use Sikh wording?', 'क्या इसमें सिख शब्द होते हैं?'),
        a: n('Yes. Gurpurab cards open with Sikh wording such as Ik Onkar and never show Hindu or Muslim sacred marks.', 'हाँ। गुरपुरब के कार्ड सिख शब्दों जैसे इक ओंकार से शुरू होते हैं और उनमें हिन्दू या मुस्लिम धार्मिक चिह्न नहीं आते।'),
      },
    ],
    related: ['anand-karaj', 'lohri', 'puja', 'diwali'],
  }),

  // ---------------------------------------------------------------- trips
  make('group-trip', {
    name: n('Group trip', 'ग्रुप ट्रिप'),
    title: 'Group Trip Invitation & Itinerary Page Maker',
    description: 'Plan a friends’ trip or office offsite: an invitation card, a WhatsApp video and a page with dates, itinerary, map and who is in. 12 languages. Free to try.',
    h1: n('Group trip invitations', 'ग्रुप ट्रिप के निमंत्रण'),
    intro: n(
      'Beaches, mountains and boarding-pass designs: invite the gang, put the plan day by day on a page, and see who is in.',
      'समुद्र, पहाड़ और बोर्डिंग पास वाले डिज़ाइन: टोली को बुलाइए, दिन-ब-दिन का प्लान एक पेज पर रखिए और देखिए कौन चल रहा है।',
    ),
    faq: [
      {
        q: n('Can I share the itinerary?', 'क्या यात्रा का प्लान शेयर कर सकते हैं?'),
        a: n('Yes. Add each day or stop as a function with its time and place; the page shows them in order with maps.', 'हाँ। हर दिन या पड़ाव को समय और जगह के साथ एक कार्यक्रम की तरह जोड़िए; पेज उन्हें नक्शों के साथ क्रम से दिखाता है।'),
      },
    ],
    related: ['family-trip', 'holiday-greeting', 'reunion', 'wedding'],
  }),
  make('family-trip', {
    name: n('Family trip', 'फ़ैमिली ट्रिप'),
    title: 'Family Trip & Yatra Invitation Page Maker',
    description: 'Invite the family on a holiday or tirth yatra with a card, a WhatsApp video and a page with dates, stops and a map. Hindi, English and 10 more languages.',
    h1: n('Family trip and yatra invitations', 'फ़ैमिली ट्रिप और यात्रा के निमंत्रण'),
    intro: n('From a hill-station holiday to a tirth yatra: one card for the family group and one page with the plan.', 'हिल स्टेशन की छुट्टी से लेकर तीर्थ यात्रा तक: परिवार के ग्रुप के लिए एक कार्ड और प्लान वाला एक पेज।'),
    faq: [],
    related: ['group-trip', 'holiday-greeting', 'reunion', 'milestone-birthday'],
  }),
  make('holiday-greeting', {
    name: n('Holiday greeting', 'छुट्टियों की शुभकामना'),
    title: 'Holiday Greeting Card & Season’s Greetings Maker',
    description: 'Make a season’s greetings or happy holidays card or short video from your family or company to forward on WhatsApp. Postcard designs. Free to make.',
    h1: n('Holiday and season’s greetings cards', 'छुट्टियों और त्योहारों के शुभकामना कार्ड'),
    intro: n('Postcard and travel designs for season’s greetings from your family or team, as an image or a short video.', 'आपके परिवार या टीम की ओर से शुभकामनाओं के लिए पोस्टकार्ड और यात्रा वाले डिज़ाइन — इमेज या छोटे वीडियो में।'),
    faq: [
      {
        q: n('Is a holiday greeting free?', 'क्या छुट्टियों की शुभकामना मुफ़्त है?'),
        a: n('Yes. Greeting cards are free to make and forward.', 'हाँ। शुभकामना कार्ड बनाना और भेजना मुफ़्त है।'),
      },
    ],
    related: ['christmas', 'new-year', 'group-trip', 'diwali'],
  }),
];
