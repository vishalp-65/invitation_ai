import type { L } from './content';
import type { OccasionGuide } from './guides';
import type { OccasionWithPage } from './routes';

/*
 * Guides for the remaining ceremonies and parties. Same rules as guides.ts: hedge customs ("in many
 * families"), English and Hindi side by side, wording people can copy with [placeholders].
 */

const n = (en: string, hi: string): L => ({ en, hi });

export const CEREMONY_GUIDES: Partial<Record<OccasionWithPage, OccasionGuide>> = {
  nikah: {
    aboutTitle: n('Nikah and walima: what the card should say', 'निकाह और वलीमा: कार्ड में क्या लिखें'),
    about: [
      n(
        'The nikah is the marriage contract itself: the proposal and acceptance before witnesses, the mehr, and a khutbah read by the qazi or imam. It is often short, so guests need the exact time. The walima is the feast given by the groom’s family afterwards, on the same day or the next.',
        'निकाह ही शादी का असल अहद है: गवाहों के सामने ईजाब-ओ-क़ुबूल, मेहर, और क़ाज़ी साहब का ख़ुतबा। यह अक्सर कम वक़्त में मुकम्मल हो जाता है, इसलिए मेहमानों को सही वक़्त बताना ज़रूरी है। वलीमा दूल्हे के घरवालों की तरफ़ से दी जाने वाली दावत है, उसी दिन या अगले दिन।',
      ),
      n(
        'Cards usually open with Bismillah, name the parents as hosts, and list nikah, dinner and rukhsati with their times. Many families add a Quranic verse about marriage, such as Surah Ar-Rum 30:21; on a card that may be thrown away, some prefer to write only the translation.',
        'कार्ड आम तौर पर बिस्मिल्लाह से शुरू होता है, वालिदैन की तरफ़ से होता है, और निकाह, तआम और रुख़्सती का वक़्त लिखा जाता है। कई घराने निकाह से जुड़ी आयत भी लिखते हैं, जैसे सूरह अर-रूम 30:21; जो कार्ड बाद में फेंका जा सकता है, उस पर कुछ लोग सिर्फ़ तर्जुमा लिखना पसंद करते हैं।',
      ),
    ],
    wording: [
      { label: n('Nikah', 'निकाह'), text: n('Bismillah ir-Rahman ir-Rahim\n\nMr & Mrs [Name] request the honour of your presence\nat the nikah of their daughter\n[Bride] with [Groom]\n(son of Mr & Mrs [Name])\n\n[Day, date] · Nikah: [time] · Dinner: [time]\n[Venue]', 'बिस्मिल्लाहिर्रहमानिर्रहीम\n\n[वालिदैन के नाम] की जानिब से\nहमारी दुख़्तर [दुल्हन] का निकाह\n[दूल्हा] (फ़रज़ंद [नाम]) के हमराह\n\n[दिन, तारीख़] · निकाह: [वक़्त] · तआम: [वक़्त]\n[जगह]\nआपकी शिरकत हमारे लिए बाइस-ए-मसर्रत होगी।') },
      { label: n('Walima', 'दावत-ए-वलीमा'), text: n('With gratitude to Allah, we invite you and your family\nto the walima of our son [Groom] and [Bride]\n[Date], [time]\n[Venue]\nYour duas are the best gift.', 'अल्लाह के फ़ज़्ल से हमारे फ़रज़ंद [दूल्हा] की दावत-ए-वलीमा में\nआप मअ अहल-ओ-अयाल मदऊ हैं।\n[तारीख़], [वक़्त]\n[जगह]') },
    ],
    tips: [
      n('If the nikah is at a masjid and dinner is elsewhere, list them as two functions with two maps.', 'निकाह मस्जिद में और दावत कहीं और हो, तो दोनों को अलग-अलग नक्शे के साथ लिखिए।'),
      n('Mention separate seating for men and women if you are arranging it, so families know where to go.', 'मर्दाना और ज़नाना इंतज़ाम अलग हो तो कार्ड पर लिख दीजिए।'),
    ],
  },

  'anand-karaj': {
    aboutTitle: n('What guests should know before an Anand Karaj', 'आनंद कारज से पहले मेहमानों को क्या बताएँ'),
    about: [
      n(
        'The Anand Karaj takes place in the presence of Sri Guru Granth Sahib Ji, usually in a gurdwara and usually in the morning. The couple walk around the Guru Granth Sahib four times as the four laavan are read and sung. Ardas and langar follow.',
        'आनंद कारज श्री गुरु ग्रंथ साहिब जी की हज़ूरी में होता है, आमतौर पर गुरुद्वारे में और सुबह के समय। चार लावाँ पढ़ी और गाई जाती हैं और जोड़ा हर लाँव के साथ परिक्रमा करता है। इसके बाद अरदास और लंगर होता है।',
      ),
      n(
        'The day moves quickly: baraat, milni and tea, then the ceremony. Print the milni time and the laavan time separately. Guests who only know evening weddings often arrive when it is nearly over.',
        'सुबह का कार्यक्रम तेज़ी से चलता है: बारात, मिलनी, चाय और फिर लावाँ। मिलनी और लावाँ का समय अलग-अलग लिखिए। शाम की शादियों के आदी मेहमान अक्सर तब पहुँचते हैं जब सब पूरा होने वाला होता है।',
      ),
    ],
    wording: [
      { label: n('Anand Karaj', 'आनंद कारज'), text: n('Ik Onkar\n\nS. [Name] and Sdn. [Name] invite you to join\nthe Anand Karaj of their son\n[Groom] Singh with [Bride] Kaur\n\nMilni: [time] · Laavan: [time] · Guru ka langar: [time]\n[Date], [Gurdwara, city]', 'इक ओंकार\n\nस. [नाम] और सरदारनी [नाम] अपने सपुत्र\n[दूल्हा] सिंह और [दुल्हन] कौर के आनंद कारज पर\nआपको सपरिवार आमंत्रित करते हैं\n\nमिलनी: [समय] · लावाँ: [समय] · गुरु का लंगर: [समय]\n[तारीख़], [गुरुद्वारा, शहर]') },
      { label: n('Note for first-time guests', 'पहली बार आने वालों के लिए'), text: n('Please cover your head and remove your shoes before entering the darbar hall. Scarves are kept at the entrance. We sit on the floor; chairs are available for those who need them.', 'दरबार हॉल में जाने से पहले सिर ढकें और जूते उतार दें। रुमाल प्रवेश द्वार पर मिलेंगे। सब ज़मीन पर बैठते हैं; ज़रूरतमंदों के लिए कुर्सियाँ हैं।') },
    ],
    tips: [
      n('Ask guests not to bring alcohol or tobacco anywhere on the gurdwara premises, including the car park.', 'मेहमानों से कहिए कि गुरुद्वारा परिसर में, पार्किंग में भी, शराब या तंबाकू न लाएँ।'),
      n('Keep the evening party on a separate card. Its tone is very different from the morning.', 'शाम की पार्टी का कार्ड अलग रखिए, क्योंकि उसका माहौल सुबह से बिलकुल अलग होता है।'),
    ],
  },

  'christian-wedding': {
    aboutTitle: n('Church wedding invitation wording in India', 'चर्च की शादी का निमंत्रण'),
    about: [
      n(
        'A church wedding is either a nuptial mass, with communion, or a shorter service of vows, readings and hymns. Say which it is, because one can take over an hour and the other about forty minutes. The reception is usually the same evening, with the cake, the toast and the first dance.',
        'चर्च की शादी या तो कम्यूनियन के साथ पूरी मास होती है, या प्रतिज्ञा, बाइबल पाठ और भजनों की छोटी प्रार्थना सभा। कौन-सी है, यह लिखिए, क्योंकि एक में घंटे से ज़्यादा और दूसरी में लगभग चालीस मिनट लगते हैं। रिसेप्शन अक्सर उसी शाम होता है, केक, टोस्ट और पहले नृत्य के साथ।',
      ),
      n(
        'Traditional cards carry a Bible verse and both sets of parents as hosts. Families from Kerala, Goa, Mangaluru and the North-East have their own events around the wedding, such as madhuram veppu or roce, which deserve their own invitation for close relatives.',
        'पारंपरिक कार्ड में बाइबल का एक वचन और दोनों ओर के माता-पिता के नाम होते हैं। केरल, गोवा, मंगलुरु और पूर्वोत्तर के परिवारों में शादी से पहले अपनी रस्में होती हैं, जैसे मधुरम वेप्पु या रोस, जिनका अलग निमंत्रण क़रीबी रिश्तेदारों को भेजा जाता है।',
      ),
    ],
    wording: [
      { label: n('Formal', 'औपचारिक'), text: n('“Love is patient, love is kind.” 1 Corinthians 13:4\n\nMr & Mrs [Name]\nrequest the honour of your presence\nat the Holy Matrimony of their daughter\n[Bride] to [Groom]\nson of Mr & Mrs [Name]\n\n[Day, date] at [time], [Church, city]\nReception to follow at [venue], [time]', '“प्रेम धीरजवंत है, और कृपालु है।” 1 कुरिन्थियों 13:4\n\nश्री एवं श्रीमती [नाम] अपनी पुत्री\n[दुल्हन] और [दूल्हा]\n(पुत्र श्री एवं श्रीमती [नाम])\nके पवित्र विवाह में आपको सादर आमंत्रित करते हैं\n\n[दिन, तारीख़], [समय], [चर्च, शहर]\nरिसेप्शन: [स्थान], [समय]') },
      { label: n('From the couple', 'जोड़े की ओर से'), text: n('We’re saying “I do” on [date]!\nCome and sing with us at [church], [time],\nand dance with us at [venue] afterwards.\n\n[Names]', '[तारीख़] को हम एक-दूसरे को “हाँ” कह रहे हैं!\n[चर्च] में [समय] बजे हमारे साथ प्रार्थना कीजिए,\nऔर फिर [स्थान] पर हमारे साथ झूमिए।\n\n[नाम]') },
    ],
    tips: [
      n('Ask your parish about rules for photography, music and covered shoulders, and pass them on with the invitation.', 'फ़ोटोग्राफ़ी, संगीत और पहनावे के बारे में अपने चर्च के नियम पूछ लीजिए और निमंत्रण के साथ बता दीजिए।'),
      n('If dates fall in Lent or Advent, check with the priest before printing: some parishes avoid weddings then.', 'तारीख़ लेंट या एडवेंट में पड़ रही हो, तो छपवाने से पहले पादरी से पूछ लीजिए; कुछ चर्च उन दिनों विवाह नहीं कराते।'),
    ],
  },

  annaprashan: {
    aboutTitle: n('What happens at an annaprashan', 'अन्नप्राशन में क्या होता है'),
    about: [
      n(
        'Annaprashan is a baby’s first taste of solid food, usually held at around six months. An elder, often the maternal uncle or a grandparent, feeds the first spoon of kheer or payesh. Bengalis call it mukhe bhaat and Malayalis choroonu, which many families hold at a temple such as Guruvayur.',
        'अन्नप्राशन में बच्चा पहली बार अन्न चखता है, आमतौर पर लगभग छह महीने की उम्र में। घर के बड़े, अक्सर मामा या दादा-दादी, खीर या पायेश का पहला चम्मच खिलाते हैं। बंगाल में इसे मुखे भात और केरल में चोरूणु कहते हैं, जिसे कई परिवार गुरुवायूर जैसे मंदिर में कराते हैं।',
      ),
      n(
        'In many homes a tray is then placed before the baby with a book, a pen, soil and some gold or coins. Whatever the child reaches for is taken, with a smile, as a hint of the future. Guests love this part, so give its time too.',
        'कई घरों में फिर बच्चे के सामने एक थाली रखी जाती है जिसमें किताब, कलम, मिट्टी और सोना या सिक्के होते हैं। बच्चा जो उठाए, उसे हँसी-ख़ुशी भविष्य का संकेत माना जाता है। मेहमानों को यह पल सबसे प्यारा लगता है, इसलिए इसका समय भी लिखिए।',
      ),
    ],
    wording: [
      { label: n('Traditional', 'पारंपरिक'), text: n('With the blessings of our elders\nwe invite you to the annaprashan of our [son / daughter]\n[Baby’s name]\n\n[Day, date]\nFirst rice: [time] · Lunch: [time]\n[Address]\n[Grandparents] · [Parents]', 'बड़ों के आशीर्वाद से\nहमारे सुपुत्र / सुपुत्री [नाम] के\nअन्नप्राशन संस्कार में आप सपरिवार आमंत्रित हैं\n\n[दिन, दिनांक]\nअन्नप्राशन: [समय] · भोजन: [समय]\n[पता]\n[दादा-दादी] · [माता-पिता]') },
      { label: n('In the baby’s voice', 'बच्चे की ओर से'), text: n('Six months of milk is enough!\nI’m having my first real meal on [date] at [time].\nCome and watch me make a mess.\n[Address]\n\n[Baby’s name]', 'छह महीने दूध बहुत हो गया!\n[तारीख़] को [समय] बजे मैं पहली बार खाना खाऊँगा।\nमेरी शरारत देखने ज़रूर आइए।\n[पता]\n\n[नाम]') },
    ],
    tips: [
      n('Plan the feeding between naps and keep it early; a tired baby will not wait for the muhurat photo.', 'समय बच्चे की नींद के हिसाब से और जल्दी रखिए; थका हुआ बच्चा फ़ोटो का इंतज़ार नहीं करता।'),
      n('Ask guests with a cold to stay back, politely. Nobody minds when it is for a baby.', 'जिन्हें सर्दी-ज़ुकाम हो, उनसे नम्रता से दूर से आशीर्वाद देने को कहिए।'),
    ],
  },

  upanayana: {
    aboutTitle: n('What happens at a janeu ceremony', 'जनेऊ संस्कार में क्या होता है'),
    about: [
      n(
        'Upanayana, also called janeu, munj or poonal, marks the start of a boy’s learning. He receives the sacred thread and is taught the Gayatri mantra by his father or guru. In a playful and moving moment he then asks for bhiksha, first from his mother.',
        'उपनयन को जनेऊ, मुंज या पूनल भी कहते हैं; यह बालक की विद्या के आरंभ का संस्कार है। उसे यज्ञोपवीत धारण कराया जाता है और पिता या गुरु गायत्री मंत्र की दीक्षा देते हैं। फिर वह भिक्षा माँगता है, सबसे पहले अपनी माँ से।',
      ),
      n(
        'The rituals can take most of a morning, and the relatives who give bhiksha have a part in them. Tell those close family members their time separately. For everyone else, the blessing and lunch are the natural time to arrive.',
        'संस्कार में लगभग पूरी सुबह लग जाती है, और भिक्षा देने वाले रिश्तेदारों की इसमें भूमिका होती है। उन्हें उनका समय अलग से बताइए। बाक़ी मेहमानों के लिए आशीर्वाद और भोजन का समय सबसे ठीक रहता है।',
      ),
    ],
    wording: [
      { label: n('Formal', 'औपचारिक'), text: n('|| Shri Ganeshaya Namah ||\n\nWith the blessings of [Grandparents]\nwe invite you to the Upanayana of\nChi. [Name]\n\n[Day, date]\nMuhurat: [time] · Bhiksha: [time] · Lunch: [time]\n[Venue]\n\n[Parents]', '॥ श्री गणेशाय नमः ॥\n\n[दादा-दादी] के शुभाशीर्वाद से\nचि. [नाम] के यज्ञोपवीत संस्कार में\nआप सपरिवार सादर आमंत्रित हैं\n\n[दिन, दिनांक]\nमुहूर्त: [समय] · भिक्षा: [समय] · प्रीतिभोज: [समय]\n[स्थान]\n\nनिवेदक: [माता-पिता]') },
      { label: n('WhatsApp', 'WhatsApp के लिए'), text: n('[Name] is taking his first step as a student of the old way.\nPlease come and bless him on [date], lunch from [time], at [venue].', 'हमारे [नाम] का जनेऊ [तारीख़] को है। भिक्षा और आशीर्वाद के लिए [समय] बजे तक [स्थान] पर ज़रूर पधारिए।') },
    ],
    tips: [
      n('Use your own community’s word in the heading: munj in Marathi, poonal in Tamil, brahmopadesam for many South Indian families.', 'शीर्षक में अपने समाज का शब्द लिखिए: मराठी में मुंज, तमिल में पूनल, कई दक्षिण भारतीय परिवारों में ब्रह्मोपदेशम।'),
      n('If it is held just before a wedding in the family, list it as a separate function so guests don’t confuse the mornings.', 'घर की शादी से ठीक पहले हो रहा हो, तो इसे अलग कार्यक्रम के रूप में लिखिए।'),
    ],
  },

  jagran: {
    aboutTitle: n('Jagran or Mata ki chowki: which one are you hosting?', 'जागरण या माता की चौकी: क्या फ़र्क़ है'),
    about: [
      n(
        'A jagran runs through the night: the jyot is lit in the evening, bhajans continue till dawn, and it closes with the katha of Tara Rani and aarti. A Mata ki chowki has the same devotion in three or four hours, usually in the evening, which suits families with children and work the next day.',
        'जागरण पूरी रात चलता है: शाम को ज्योत प्रज्वलित होती है, भोर तक भजन चलते हैं, और तारा रानी की कथा व आरती के साथ समापन होता है। माता की चौकी में वही भक्ति तीन-चार घंटे में होती है, अक्सर शाम को, इसलिए बच्चों और नौकरी वाले परिवारों के लिए आसान रहती है।',
      ),
      n(
        'Families hold one to give thanks: for a wedding, a birth, a new home or a wish fulfilled. Saying why in one line makes the invitation personal, and guests often bring a chunri or prasad in return.',
        'परिवार इसे धन्यवाद के रूप में रखते हैं: शादी, संतान, नए घर या पूरी हुई मन्नत के लिए। एक पंक्ति में कारण लिख देने से निमंत्रण अपना लगता है, और कई मेहमान चुनरी या प्रसाद लेकर आते हैं।',
      ),
    ],
    wording: [
      { label: n('Jagran', 'जागरण'), text: n('Jai Mata Di!\nWith Maa’s blessings the [Surname] family is holding\na Bhagwati Jagran\n\n[Date]\nJyot: [time] · Bhajans by [mandali]: [time] · Aarti and prasad: [time]\n[Address]', 'जय माता दी!\nमाँ भगवती की असीम कृपा से\n[उपनाम] परिवार की ओर से विशाल भगवती जागरण\n\n[दिनांक]\nज्योत प्रज्वलन: [समय] · भजन ([मंडली]): [समय] · आरती और प्रसाद: [समय]\n[पता]') },
      { label: n('Mata ki chowki', 'माता की चौकी'), text: n('Chalo bulawa aaya hai!\nMata ki chowki at our home, [date], [time] to [time]\nfollowed by bhandara\n[Name], [address]', 'चलो बुलावा आया है, माता ने बुलाया है!\n[दिनांक] को [समय] से [समय] तक हमारे घर माता की चौकी है,\nउपरांत भंडारा।\n[नाम], [पता]') },
    ],
    tips: [
      n('Tell neighbours early. Loudspeakers have a legal cut-off, 10 pm in most places, so plan to go unamplified or indoors after that.', 'पड़ोसियों को पहले बता दीजिए। लाउडस्पीकर की क़ानूनी समय-सीमा होती है, ज़्यादातर जगह रात 10 बजे; उसके बाद बिना माइक या बंद हॉल में भजन रखिए।'),
      n('Elders may not stay all night. Give the times of the main aarti so they can choose.', 'बड़े-बुज़ुर्ग पूरी रात नहीं रुक पाते। मुख्य आरती का समय लिखिए ताकि वे उसी हिसाब से आएँ।'),
    ],
  },

  bhandara: {
    aboutTitle: n('Announcing a bhandara so people actually come', 'भंडारे की सूचना कैसे दें'),
    about: [
      n(
        'A bhandara is a free community meal offered as prasad, after a katha, a temple’s foundation day, Hanuman Jayanti, or in someone’s memory. Unlike other invitations it has no guest list: the whole neighbourhood is welcome, and the card is meant to be forwarded.',
        'भंडारा प्रसाद के रूप में सबके लिए निःशुल्क भोजन है, जो कथा के बाद, मंदिर के स्थापना दिवस, हनुमान जयंती या किसी की स्मृति में रखा जाता है। इसमें मेहमानों की सूची नहीं होती: पूरा मोहल्ला आमंत्रित होता है, और कार्ड आगे भेजने के लिए ही बनता है।',
      ),
      n(
        'So keep it to what a stranger needs: the occasion, the date, the hours prasad will be served, and a landmark. In larger cities, check whether the local authority needs notice before you serve on a public road.',
        'इसलिए उतना ही लिखिए जितना एक अनजान व्यक्ति को चाहिए: अवसर, तारीख़, प्रसाद कब से कब तक मिलेगा, और पास की कोई पहचान वाली जगह। बड़े शहरों में सड़क पर वितरण से पहले स्थानीय प्रशासन की अनुमति के बारे में पूछ लीजिए।',
      ),
    ],
    wording: [
      { label: n('Announcement to forward', 'आगे भेजने के लिए'), text: n('Vishal Bhandara\nOn the occasion of [occasion]\n\n[Day, date]\nPrasad from [time] to [time]\n[Place], near [landmark]\n\nEveryone is welcome. Please come with family, and please forward.', 'विशाल भंडारा\n[अवसर] के पावन उपलक्ष्य में\n\n[दिन, दिनांक]\nप्रसाद वितरण: [समय] से [समय] तक\n[स्थान], [पहचान] के पास\n\nसभी भक्त सादर आमंत्रित हैं। कृपया सपरिवार पधारें और यह सूचना आगे भेजें।') },
      { label: n('In memory', 'स्मृति में'), text: n('In loving memory of [name], our family is offering prasad\non [date], [time] to [time], at [place].\nPlease join us and remember [him / her] with us.', 'हमारे पूज्य [नाम] की पुण्य स्मृति में\n[दिनांक] को [समय] से [समय] तक [स्थान] पर प्रसाद वितरण है।\nआप पधारकर उन्हें अपनी श्रद्धांजलि दें।') },
    ],
    tips: [
      n('Ask for volunteers on the same message: serving, water and cleaning need more hands than cooking.', 'उसी संदेश में सेवादार भी बुलाइए: परोसने, पानी और सफ़ाई में खाना बनाने से ज़्यादा हाथ लगते हैं।'),
      n('Mention leaf plates or steel, and where the bins are. A clean street the next morning is part of the seva.', 'पत्तल या स्टील के बर्तन और कूड़ेदान की व्यवस्था बताइए। अगली सुबह साफ़ सड़क भी सेवा का हिस्सा है।'),
    ],
  },

  retirement: {
    aboutTitle: n('Retirement invitations, from the family or the office', 'सेवानिवृत्ति का निमंत्रण: परिवार या दफ़्तर की ओर से'),
    about: [
      n(
        'There are often two events. The office farewell is on the last working day, with colleagues and a memento. The family celebration follows on an evening or weekend, and old batchmates and former colleagues come to it. Send each its own invitation.',
        'अक्सर दो कार्यक्रम होते हैं। दफ़्तर की विदाई आख़िरी कार्यदिवस पर होती है, सहकर्मियों और स्मृति-चिह्न के साथ। परिवार का समारोह किसी शाम या छुट्टी के दिन होता है, जिसमें पुराने साथी और रिश्तेदार आते हैं। दोनों का निमंत्रण अलग भेजिए।',
      ),
      n(
        'State the years of service, the department or school, and the last designation. Former colleagues recognise those faster than a photo. In government service the correct word is superannuation, or सेवानिवृत्ति in Hindi.',
        'सेवा के वर्ष, विभाग या विद्यालय और अंतिम पद लिखिए। पुराने साथी फ़ोटो से पहले इन्हीं से पहचानते हैं। सरकारी सेवा में “अधिवर्षता आयु पूर्ण कर सेवानिवृत्ति” लिखा जाता है।',
      ),
    ],
    wording: [
      { label: n('From the family', 'परिवार की ओर से'), text: n('After [number] years of alarm clocks, [name] is finally switching his off.\nPlease join us to celebrate his retirement from [organisation]\n[Day, date], [time]\n[Venue]\n\n[Family names]', '[संख्या] वर्षों की समर्पित सेवा के बाद\nहमारे पूज्य श्री [नाम] [विभाग] से [पद] के रूप में सेवानिवृत्त हो रहे हैं।\nइस अवसर पर आयोजित सम्मान समारोह एवं प्रीतिभोज में आप सादर आमंत्रित हैं।\n[दिन, दिनांक], [समय], [स्थान]\n\n[परिवार]') },
      { label: n('From colleagues', 'सहकर्मियों की ओर से'), text: n('[Name] taught half of us our jobs.\nCome and say thank you before the last day.\n[Date], [time], [room / venue]\nBring one story, no longer than two minutes.', 'श्री / श्रीमती [नाम] के विदाई समारोह में आप आमंत्रित हैं।\n[दिनांक], [समय], [स्थान]\nउनके साथ की एक याद ज़रूर साझा कीजिए।') },
    ],
    tips: [
      n('Ask two or three people to speak, and tell them in advance. An open mic at a retirement runs for hours.', 'दो-तीन लोगों को ही बोलने के लिए पहले से कह दीजिए, वरना भाषण घंटों चलते हैं।'),
      n('Collect old photographs on the invitation link, for a wall or a slideshow on the day.', 'पुरानी तस्वीरें पहले से मँगवा लीजिए, ताकि उस दिन स्लाइड शो बन सके।'),
    ],
  },

  'shop-opening': {
    aboutTitle: n('Inviting people to a shop or office opening', 'दुकान या दफ़्तर के शुभारंभ का निमंत्रण'),
    about: [
      n(
        'An opening has two audiences. Family, friends and suppliers come for the puja and the ribbon at the muhurat. Customers come later in the day, and for them the card is also your first advertisement: name, what you sell, address, hours.',
        'शुभारंभ में दो तरह के लोग आते हैं। परिवार, मित्र और सप्लायर मुहूर्त पर पूजा और फ़ीता काटने के समय आते हैं। ग्राहक दिन में बाद में आते हैं, और उनके लिए यही कार्ड आपका पहला विज्ञापन है: नाम, काम, पता और समय।',
      ),
      n(
        'Many families write the name of the elder who will inaugurate the shop, and of the parents who blessed the venture. If you have a chief guest, confirm the spelling and designation before the card goes out.',
        'कई परिवार उद्घाटन करने वाले बड़े-बुज़ुर्ग का और आशीर्वाद देने वाले माता-पिता का नाम लिखते हैं। मुख्य अतिथि हों तो नाम की वर्तनी और पद भेजने से पहले पक्का कर लीजिए।',
      ),
    ],
    wording: [
      { label: n('Family and friends', 'परिवार और मित्रों के लिए'), text: n('|| Shubh Labh ||\n\nWith your good wishes we are opening\n[Shop name]\n[What you sell]\n\n[Day, date] · Puja: [time] · Inauguration: [time]\nBy the hands of [name]\n[Address, landmark]\n\n[Owner’s name] and family', '॥ शुभ लाभ ॥\n\nआपकी शुभकामनाओं से हमारे नए प्रतिष्ठान\n[दुकान का नाम]\nका शुभारंभ होने जा रहा है\n\n[दिन, दिनांक] · पूजन: [समय] · उद्घाटन: [समय]\nकर-कमलों द्वारा: [नाम]\n[पता, पहचान]\n\nनिवेदक: [नाम] एवं परिवार') },
      { label: n('For customers', 'ग्राहकों के लिए'), text: n('Now open in [area]!\n[Shop name]: [what you sell]\nFrom [date], [opening time] to [closing time]\nOpening week: [offer]\n[Address] · [phone]', 'अब [क्षेत्र] में भी!\n[दुकान का नाम]: [आप क्या बेचते हैं]\n[दिनांक] से, [समय] से [समय] तक\nशुरुआती सप्ताह का ऑफ़र: [ऑफ़र]\n[पता] · [फ़ोन]') },
    ],
    tips: [
      n('Create your Google Maps listing before the invitation goes out, so the link finds the shop and not the street.', 'निमंत्रण भेजने से पहले Google Maps पर दुकान जोड़ लीजिए, ताकि लिंक सीधे दुकान तक पहुँचाए।'),
      n('Put the board, electricity and billing machine on a checklist for the day before. The muhurat will not wait.', 'बोर्ड, बिजली और बिलिंग मशीन एक दिन पहले जाँच लीजिए। मुहूर्त रुकता नहीं है।'),
    ],
  },

  corporate: {
    aboutTitle: n('Writing a corporate event invitation people accept', 'कंपनी के कार्यक्रम का निमंत्रण कैसे लिखें'),
    about: [
      n(
        'A busy professional gives an invitation five seconds. Lead with what they get (a launch, a talk, a dinner with peers), then the date, the length and the place. Titles of speakers matter more than adjectives.',
        'व्यस्त व्यक्ति निमंत्रण को पाँच सेकंड देता है। पहले लिखिए कि उन्हें क्या मिलेगा (लॉन्च, वार्ता, साथियों के साथ भोजन), फिर तारीख़, अवधि और जगह। विशेषणों से ज़्यादा वक्ताओं के पद काम आते हैं।',
      ),
      n(
        'For an annual day, a Diwali dinner or a family day, say whether spouses and children are invited, and whether the bus is arranged. Those two questions fill HR’s inbox every year.',
        'वार्षिक दिवस, दीपावली भोज या फ़ैमिली डे हो, तो लिखिए कि जीवनसाथी और बच्चे आमंत्रित हैं या नहीं, और बस का इंतज़ाम है या नहीं। हर साल HR से सबसे ज़्यादा यही दो सवाल पूछे जाते हैं।',
      ),
    ],
    wording: [
      { label: n('Client event', 'ग्राहकों के लिए'), text: n('[Company] invites you to the launch of [product]\n\n[Day, date], [start] to [end]\n[Venue, city]\nSpeakers: [name, title], [name, title]\nFollowed by dinner\n\nKindly confirm by [date]: [link]', '[कंपनी] आपको [उत्पाद] के शुभारंभ पर सादर आमंत्रित करती है\n\n[दिन, दिनांक], [समय] से [समय] तक\n[स्थान, शहर]\nवक्ता: [नाम, पद]\nउपरांत रात्रिभोज\n\nकृपया [दिनांक] तक पुष्टि करें: [लिंक]') },
      { label: n('Team event', 'टीम के लिए'), text: n('Laptops closed by 4 pm!\n[Company] annual day, [date], [venue]\nBuses leave the office at [time] and return by [time].\nFamilies welcome. RSVP with headcount by [date].', 'शाम 4 बजे लैपटॉप बंद!\n[कंपनी] का वार्षिक दिवस, [दिनांक], [स्थान]\nबस दफ़्तर से [समय] पर चलेगी, वापसी [समय] तक।\nपरिवार भी आमंत्रित है। [दिनांक] तक संख्या बताइए।') },
    ],
    tips: [
      n('Expect some no-shows at free client events, and send a reminder the day before and again that morning.', 'निःशुल्क कार्यक्रमों में कुछ लोग नहीं आ पाते, इसलिए एक दिन पहले और उसी सुबह याद दिलाइए।'),
      n('Add parking and entry details. Office towers often need a name at the gate.', 'पार्किंग और प्रवेश की जानकारी दीजिए। कई इमारतों में गेट पर नाम दर्ज होना ज़रूरी होता है।'),
    ],
  },

  'first-birthday': {
    aboutTitle: n('Planning a first birthday invitation', 'पहले जन्मदिन का निमंत्रण'),
    about: [
      n(
        'The first birthday is really a party for the family: it is often the first time many relatives meet the baby. In some communities it comes with a puja, a mundan or ear-piercing the same morning, so one invitation may cover a ceremony and an evening party.',
        'पहला जन्मदिन असल में पूरे परिवार का उत्सव होता है: कई रिश्तेदार बच्चे से पहली बार तभी मिलते हैं। कुछ समुदायों में उसी सुबह पूजा, मुंडन या कर्णवेध भी होता है, इसलिए एक ही निमंत्रण में सुबह का संस्कार और शाम की पार्टी दोनों आ सकते हैं।',
      ),
      n(
        'Twelve photos, one for each month, is the most loved idea for the card or video. Keep the party itself short: two hours around cake-cutting suits a one-year-old far better than a four-hour evening.',
        'बारह महीनों की बारह तस्वीरें कार्ड या वीडियो के लिए सबसे पसंद की जाती हैं। पार्टी छोटी रखिए: एक साल के बच्चे के लिए केक काटने के आसपास दो घंटे, लंबी शाम से कहीं बेहतर हैं।',
      ),
    ],
    wording: [
      { label: n('From the parents', 'माता-पिता की ओर से'), text: n('One year, countless nappies, zero regrets.\nOur [name] is turning ONE!\n\nCake at [time] on [day, date]\n[Venue]\nCome and celebrate that we all survived.\n\n[Parents’ names]', 'देखते-देखते एक साल हो गया!\nहमारी लाडली / हमारे लाडले [नाम] का पहला जन्मदिन\n\n[दिन, दिनांक], केक [समय] बजे\n[स्थान]\nआपके आशीर्वाद के बिना यह दिन अधूरा है।\n\n[माता-पिता]') },
      { label: n('Puja and party', 'पूजा और पार्टी'), text: n('[Name] turns one on [date]!\nPuja at home: [time], [address]\nParty: [time] to [time], [venue]\nCome for either, or for both.', '[नाम] का पहला जन्मदिन, [दिनांक]\nघर पर पूजा: [समय], [पता]\nशाम की पार्टी: [समय] से [समय], [स्थान]\nजिसमें सुविधा हो, ज़रूर आइए।') },
    ],
    tips: [
      n('Choose the time around the nap, not the guests. A fresh baby means better photos.', 'समय मेहमानों से नहीं, बच्चे की नींद से तय कीजिए। तरोताज़ा बच्चे की तस्वीरें भी अच्छी आती हैं।'),
      n('Mention return gifts only if older children need to be counted: ask parents for ages with the RSVP.', 'रिटर्न गिफ़्ट के लिए RSVP में बच्चों की संख्या और उम्र पूछ लीजिए।'),
    ],
  },

  'milestone-birthday': {
    aboutTitle: n('Inviting guests to a 50th, 60th or 75th birthday', '50वें, 60वें या 75वें जन्मदिन का निमंत्रण'),
    about: [
      n(
        'The big birthdays have names. Sixty is Shashtipurti or Shashtiabdapurthi, when many South Indian couples renew their vows; seventy-five is Amrit Mahotsav; eighty, or a thousand full moons, is Sahasra Chandra Darshan. If your family is holding the ritual, put its name in the heading.',
        'बड़े जन्मदिनों के अपने नाम हैं। साठ पर षष्टिपूर्ति, जब कई दक्षिण भारतीय दंपति फिर से विवाह की रस्म करते हैं; पचहत्तर पर अमृत महोत्सव; और अस्सी के आसपास, हज़ार पूर्णिमा पूरी होने पर सहस्र चंद्र दर्शन। विधि हो रही हो तो शीर्षक में उसका नाम लिखिए।',
      ),
      n(
        'The children usually host, so the card should sound like them. A then-and-now pair of photos does more than a long tribute, and a line inviting guests to bring an old photograph starts half the conversations.',
        'निमंत्रण अक्सर बच्चों की ओर से होता है, इसलिए शब्द भी उन्हीं के होने चाहिए। तब और अब की दो तस्वीरें लंबी प्रशंसा से ज़्यादा कहती हैं, और पुरानी तस्वीर साथ लाने का अनुरोध बातचीत शुरू करा देता है।',
      ),
    ],
    wording: [
      { label: n('60th, with puja', '60वाँ, पूजा के साथ'), text: n('Our father taught us everything except how to keep a secret,\nso he already knows about this.\n\nShashtipurti of [name]\n[Day, date] · Puja: [time] · Lunch: [time]\n[Venue]\nWith love, [children’s names]', 'हमारे पूज्य पिताजी श्री [नाम]\nजीवन के साठ गौरवशाली वर्ष पूर्ण कर रहे हैं।\nषष्टिपूर्ति समारोह में आप सपरिवार सादर आमंत्रित हैं।\n[दिन, दिनांक] · पूजन: [समय] · भोजन: [समय]\n[स्थान]\nनिवेदक: [बच्चों के नाम]') },
      { label: n('50th party', '50वें की पार्टी'), text: n('Half a century, still not out!\n[Name] turns 50 on [date].\nMusic from the 80s and 90s, dinner from [time], [venue].\nBring your dancing shoes and your reading glasses.', 'पचास पूरे, पारी अभी जारी है!\n[नाम] का 50वाँ जन्मदिन, [दिनांक]\n[समय] से, [स्थान]\nपुराने गाने, पुराने दोस्त और लज़ीज़ खाना।') },
    ],
    tips: [
      n('Choose a venue with few stairs and real chairs. Many guests are the same age as the guest of honour.', 'ऐसी जगह चुनिए जहाँ सीढ़ियाँ कम और कुर्सियाँ आरामदेह हों; कई मेहमान भी उसी उम्र के होंगे।'),
      n('For a surprise, put the word SURPRISE above the name, and give a phone number that isn’t theirs.', 'सरप्राइज़ हो तो नाम से ऊपर बड़े अक्षरों में लिखिए, और संपर्क में किसी और का नंबर दीजिए।'),
    ],
  },

  'kitty-party': {
    aboutTitle: n('Kitty party invitation ideas', 'किटी पार्टी के निमंत्रण के आइडिया'),
    about: [
      n(
        'A kitty meets every month, so the group already knows the who and the why. The invitation is for what changes: whose turn it is to host, the theme, the dress code, the games and the time it starts.',
        'किटी हर महीने होती है, इसलिए कौन और क्यों सब जानते हैं। निमंत्रण उस बात के लिए होता है जो हर बार बदलती है: इस बार मेज़बान कौन है, थीम, ड्रेस कोड, खेल और शुरू होने का समय।',
      ),
      n(
        'Themes that need no shopping get the best turnout: one colour, retro Bollywood, sarees from your mother’s cupboard, or the season, such as Teej in the rains and Lohri in January.',
        'जिन थीम में ख़रीदारी न करनी पड़े, उनमें सबसे ज़्यादा लोग तैयार होकर आते हैं: एक रंग, पुराना बॉलीवुड, माँ की अलमारी की साड़ी, या मौसम के हिसाब से, जैसे सावन में तीज और जनवरी में लोहड़ी।',
      ),
    ],
    wording: [
      { label: n('Themed kitty', 'थीम वाली किटी'), text: n('Lights, camera, kitty!\nThis month at [host]’s: retro Bollywood\n[Date], [time] sharp\n[Address]\nFirst tambola ticket is free for the best Helen.\nLatecomers sing.', 'लाइट, कैमरा, किटी!\nइस बार [मेज़बान] के घर: रेट्रो बॉलीवुड\n[दिनांक], ठीक [समय] बजे\n[पता]\nबेस्ट ड्रेस को इनाम, और देर से आने वालों को गाना पड़ेगा।') },
      { label: n('Simple', 'सीधा-सादा'), text: n('Ladies, it’s my turn!\nKitty at my place on [date] at [time].\nLunch, tambola and all the news that can’t go on WhatsApp.\n\n[Name]', 'सखियों, इस बार बारी मेरी है!\n[दिनांक] को [समय] बजे मेरे घर किटी है।\nखाना, तंबोला और वे बातें जो WhatsApp पर नहीं हो सकतीं।\n\n[नाम]') },
    ],
    tips: [
      n('Reuse one card design all year and change only the theme and host. It becomes the group’s signature.', 'साल भर एक ही डिज़ाइन रखिए और सिर्फ़ थीम और मेज़बान बदलिए; वह ग्रुप की पहचान बन जाता है।'),
      n('Put the contribution amount in the group chat, not on the card.', 'किटी की राशि कार्ड पर नहीं, ग्रुप चैट में लिखिए।'),
    ],
  },

  graduation: {
    aboutTitle: n('Graduation party invitations', 'ग्रेजुएशन पार्टी का निमंत्रण'),
    about: [
      n(
        'A graduation party thanks the people who got you there: parents, teachers, and the friend who shared notes the night before. Name the degree and the institution, because relatives will ask, and grandparents will want to tell their friends.',
        'ग्रेजुएशन पार्टी उन सबका धन्यवाद है जिनकी वजह से यहाँ तक पहुँचे: माता-पिता, शिक्षक, और वह दोस्त जिसने परीक्षा से पहली रात नोट्स दिए। डिग्री और कॉलेज का नाम ज़रूर लिखिए, क्योंकि रिश्तेदार पूछेंगे और दादा-दादी सबको बताएँगे।',
      ),
      n(
        'If parents are hosting, the tone can be proud and formal. If the graduate is inviting friends, keep it light. When the convocation itself has limited passes, say clearly that this invitation is for the party.',
        'मेज़बान माता-पिता हों तो शब्द गर्व भरे और औपचारिक रखिए; दोस्तों को बुला रहे हों तो हल्के-फुल्के। दीक्षांत समारोह के पास सीमित हों, तो साफ़ लिखिए कि यह निमंत्रण पार्टी का है।',
      ),
    ],
    wording: [
      { label: n('From proud parents', 'माता-पिता की ओर से'), text: n('Years of hard work, and one very proud family.\nPlease join us in congratulating [name]\non completing [degree] from [institution]\n\n[Day, date], [time]\n[Venue]\n\n[Parents’ names]', 'वर्षों की मेहनत रंग लाई!\nहमारी सुपुत्री / हमारे सुपुत्र [नाम] ने [संस्थान] से [डिग्री] पूरी की है।\nइस ख़ुशी में आयोजित भोज में आप सपरिवार आमंत्रित हैं।\n[दिन, दिनांक], [समय], [स्थान]\n\n[माता-पिता]') },
      { label: n('From the graduate', 'ख़ुद की ओर से'), text: n('It’s official: no more assignments!\nCome and celebrate with me on [date], from [time], at [venue].\nNo speeches, I promise. Dad makes no such promise.\n\n[Name], [degree]', 'अब कोई असाइनमेंट नहीं!\n[दिनांक] को [समय] से [स्थान] पर मेरे साथ जश्न मनाने आओ।\nभाषण नहीं होगा, मेरा वादा है। पापा की गारंटी नहीं।\n\n[नाम]') },
    ],
    tips: [
      n('Use a photo in the gown and cap if you have one; if the convocation is months away, a campus photo works as well.', 'गाउन और कैप वाली फ़ोटो हो तो लगाइए; दीक्षांत समारोह अभी दूर हो तो कैंपस की फ़ोटो भी अच्छी लगती है।'),
      n('Friends leave for jobs and other cities quickly, so hold it within a few weeks of the results.', 'दोस्त जल्दी ही नौकरी या दूसरे शहर चले जाते हैं, इसलिए परिणाम के कुछ हफ़्तों में ही पार्टी रख लीजिए।'),
    ],
  },

  farewell: {
    aboutTitle: n('Farewell invitations for school, college and office', 'स्कूल, कॉलेज और दफ़्तर की विदाई का निमंत्रण'),
    about: [
      n(
        'In schools and colleges, the juniors host and the seniors are the guests, so the card is written by one batch to another. Dress code, titles such as Mr and Ms Farewell, and the time buses leave are what everyone looks for.',
        'स्कूल-कॉलेज में जूनियर मेज़बान होते हैं और सीनियर मेहमान, यानी कार्ड एक बैच दूसरे बैच को लिखता है। सब सबसे पहले ड्रेस कोड, मिस्टर और मिस फ़ेयरवेल जैसे ख़िताब, और लौटने का समय देखते हैं।',
      ),
      n(
        'An office farewell is smaller and often arranged quietly. Confirm the date with the person leaving, invite people they worked with in other teams, and fix who will speak. Keep the new employer’s name off the card unless they have announced it themselves.',
        'दफ़्तर की विदाई छोटी और अक्सर चुपचाप तय होती है। जाने वाले से तारीख़ पक्की कर लीजिए, दूसरी टीमों के साथियों को भी बुलाइए, और तय कीजिए कि कौन बोलेगा। नई कंपनी का नाम तब तक न लिखिए जब तक उन्होंने ख़ुद न बताया हो।',
      ),
    ],
    wording: [
      { label: n('Juniors to seniors', 'जूनियर की ओर से'), text: n('You showed us the shortcuts, the canteen and the way out of trouble.\nBatch of [year], this evening is for you.\n\nFarewell [year]\n[Date], [time], [venue]\nDress code: sarees and suits\n\nWith love, Batch of [year]', 'आपने हमें रास्ते दिखाए, कैंटीन दिखाई और मुसीबत से बचना सिखाया।\nबैच [वर्ष], यह शाम आपके नाम।\n\nविदाई समारोह [वर्ष]\n[दिनांक], [समय], [स्थान]\nड्रेस कोड: साड़ी और सूट\n\nस्नेह सहित, बैच [वर्ष]') },
      { label: n('Office', 'दफ़्तर के लिए'), text: n('[Name]’s last day is [date], and the coffee machine is already missing them.\nJoin us at [time] in [place] for cake and goodbyes.\nPlease sign the card before [day]. It’s with [name].', '[नाम] का आख़िरी दिन [दिनांक] है।\n[समय] बजे [स्थान] पर केक और ढेर सारी यादों के साथ उन्हें विदा करेंगे।\nकार्ड पर अपना संदेश [दिन] तक लिख दीजिए, वह [नाम] के पास है।') },
    ],
    tips: [
      n('Start collecting photos two weeks ahead: the farewell video always takes longer than planned.', 'फ़ोटो दो हफ़्ते पहले से इकट्ठी कीजिए; विदाई का वीडियो हमेशा सोच से ज़्यादा समय लेता है।'),
      n('For schools, add the end time and a contact for parents.', 'स्कूल की विदाई में ख़त्म होने का समय और अभिभावकों के लिए संपर्क नंबर ज़रूर लिखिए।'),
    ],
  },

  reunion: {
    aboutTitle: n('Bringing the old batch back together', 'पुराने बैच को फिर से मिलाना'),
    about: [
      n(
        'The hard part of a reunion is finding people. Make the first invitation easy to forward, ask each person to add two others who are missing, and put the batch year and the school’s name at the top, so a stranger in a WhatsApp group knows whether it is for them.',
        'रीयूनियन में सबसे मुश्किल काम लोगों को ढूँढना है। पहला निमंत्रण ऐसा बनाइए जो आसानी से आगे भेजा जा सके, हर एक से कहिए कि दो और साथियों को जोड़े, और सबसे ऊपर स्कूल का नाम और बैच का वर्ष लिखिए।',
      ),
      n(
        'People come from several cities, so fix the date three to six months out and choose a long weekend. A walk through the old building, a group photo in the old order and an unhurried lunch beat any programme.',
        'लोग अलग-अलग शहरों से आते हैं, इसलिए तारीख़ तीन से छह महीने पहले तय कीजिए और लंबा सप्ताहांत चुनिए। पुरानी इमारत में एक चक्कर, उसी क्रम में ग्रुप फ़ोटो और इत्मीनान का खाना, किसी भी कार्यक्रम से बेहतर है।',
      ),
    ],
    wording: [
      { label: n('School or college batch', 'स्कूल या कॉलेज का बैच'), text: n('Attendance is compulsory this time.\n[School], batch of [year]: [number]-year reunion\n\n[Date], [time], [venue]\nContribution: ₹[amount]\nKnow someone who isn’t in the group? Please forward this.\n\n[Organisers and phone numbers]', 'इस बार हाज़िरी ज़रूरी है!\n[स्कूल], बैच [वर्ष]: [संख्या] साल बाद\n\n[दिनांक], [समय], [स्थान]\nसहयोग राशि: ₹[राशि]\nजो साथी ग्रुप में नहीं हैं, उन तक यह ज़रूर पहुँचाइए।\n\n[आयोजक और फ़ोन नंबर]') },
      { label: n('Family get-together', 'परिवार का मिलन'), text: n('The cousins have grandchildren now. It’s time.\nThe [Surname] family get-together\n[Date], [place]\nBring one old photo and one family recipe.', 'अब तो भाई-बहनों के भी नाती-पोते हो गए, मिलना तो बनता है।\n[उपनाम] परिवार का स्नेह मिलन\n[दिनांक], [स्थान]\nएक पुरानी तस्वीर और घर का एक व्यंजन साथ लाइए।') },
    ],
    tips: [
      n('Ask teachers first and arrange their travel. Half the batch will come because of them.', 'पहले शिक्षकों से पूछिए और उनके आने-जाने का इंतज़ाम कीजिए। आधा बैच उन्हीं के लिए आएगा।'),
      n('Print large name tags with the old nickname. Faces change more than people admit.', 'बड़े अक्षरों में नाम का बैज बनाइए, पुराने उपनाम के साथ। चेहरे सोच से ज़्यादा बदल जाते हैं।'),
    ],
  },

  'satyanarayan-katha': {
    aboutTitle: n('What happens at a Satyanarayan katha', 'सत्यनारायण कथा में क्या होता है'),
    about: [
      n(
        'The Satyanarayan katha honours Lord Vishnu and is told in five chapters, followed by aarti and prasad of panjiri, banana and panchamrit. It is often held on Purnima, and to give thanks for a wedding, a new home, a new job or a child.',
        'सत्यनारायण कथा भगवान विष्णु को समर्पित है और पाँच अध्यायों में सुनाई जाती है, जिसके बाद आरती और पंजीरी, केला व पंचामृत का प्रसाद होता है। यह अक्सर पूर्णिमा को, और विवाह, नए घर, नई नौकरी या संतान की ख़ुशी में रखी जाती है।',
      ),
      n(
        'The katha itself takes about an hour or more, and tradition says nobody should leave without prasad. Neighbours who cannot sit through it usually come for the aarti, so print that time as clearly as the beginning.',
        'कथा में लगभग एक घंटा या थोड़ा ज़्यादा लगता है, और परंपरा है कि कोई प्रसाद लिए बिना न जाए। जो पड़ोसी पूरी कथा में नहीं बैठ सकते, वे आरती में आते हैं, इसलिए आरती का समय भी उतना ही साफ़ लिखिए।',
      ),
    ],
    wording: [
      { label: n('Home katha', 'घर पर कथा'), text: n('|| Om Namo Bhagavate Vasudevaya ||\n\nOn the occasion of [reason], we are holding\na Shri Satyanarayan katha at our home\n\n[Day, date]\nKatha: [time] · Aarti and prasad: [time]\n[Family name], [address]', '॥ ॐ नमो भगवते वासुदेवाय ॥\n\n[अवसर] के उपलक्ष्य में हमारे निवास पर\nश्री सत्यनारायण भगवान की कथा का आयोजन है\n\n[दिन, दिनांक]\nकथा: [समय] · आरती एवं प्रसाद: [समय]\n[परिवार], [पता]\nआप सपरिवार पधारकर पुण्य के भागी बनें।') },
      { label: n('To neighbours', 'पड़ोसियों के लिए'), text: n('Namaste! We have a Satyanarayan katha at home on [date], [time].\nAarti is around [time]; do come, even if only for prasad.\n\n[Name], [flat no.]', 'नमस्ते! [दिनांक] को [समय] बजे हमारे घर सत्यनारायण कथा है।\nआरती लगभग [समय] बजे होगी; प्रसाद लेने ज़रूर आइए।\n\n[नाम], [मकान नं.]') },
    ],
    tips: [
      n('Ask the pandit for the list of samagri when you book him, not the evening before.', 'पूजन सामग्री की सूची पंडित जी से बुकिंग के समय ही ले लीजिए, एक शाम पहले नहीं।'),
      n('If lunch or dinner follows, say so; otherwise guests expect prasad only.', 'कथा के बाद भोजन भी हो तो लिखिए, वरना मेहमान सिर्फ़ प्रसाद समझेंगे।'),
    ],
  },
};
