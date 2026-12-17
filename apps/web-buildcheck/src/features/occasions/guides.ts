import type { L } from './content';
import type { OccasionWithPage } from './routes';
import { CEREMONY_GUIDES } from './guides-ceremonies';
import { FESTIVAL_GUIDES } from './guides-festivals';
import { MORE_GUIDES } from './guides-more';

/**
 * Occasion-specific body copy, so landing pages that share one layout still differ in substance:
 * what the ceremony is, ready-to-copy wording, and planning tips. English and Hindi side by side.
 * Keep customs hedged ("in many families"): practice varies by region and community.
 */
export interface OccasionGuide {
  /** Heading for the "about" block, e.g. "What happens at a haldi". */
  aboutTitle: L;
  about: L[];
  /** Wording samples; line breaks are kept. */
  wording: Array<{ label: L; text: L }>;
  tips: L[];
}

const n = (en: string, hi: string): L => ({ en, hi });

const BASE_GUIDES: Partial<Record<OccasionWithPage, OccasionGuide>> = {
  haldi: {
    aboutTitle: n('What happens at a haldi', 'हल्दी की रस्म में क्या होता है'),
    about: [
      n(
        'The haldi is usually held a day or two before the wedding, often on the morning of the wedding eve. Family and close friends apply a paste of turmeric, gram flour and rose water or curd to the bride or groom. It is believed to bless, brighten the skin and keep away the evil eye.',
        'हल्दी आमतौर पर शादी से एक-दो दिन पहले होती है, कई घरों में शादी से एक दिन पहले सुबह। परिवार और क़रीबी दोस्त दूल्हा या दुल्हन को हल्दी, बेसन और गुलाब जल या दही का उबटन लगाते हैं। माना जाता है कि इससे आशीर्वाद मिलता है, रूप निखरता है और नज़र नहीं लगती।',
      ),
      n(
        'Because it is informal and messy, the guest list is small: close family, cousins and friends. Most families ask guests to wear yellow and to dress in clothes they don’t mind getting stained.',
        'यह रस्म घरेलू और मस्ती भरी होती है, इसलिए मेहमान कम होते हैं — क़रीबी परिवार, भाई-बहन और दोस्त। ज़्यादातर परिवार मेहमानों से पीले कपड़े पहनने और ऐसे कपड़े पहनने को कहते हैं जिन पर दाग़ लगने से फ़र्क़ न पड़े।',
      ),
    ],
    wording: [
      {
        label: n('Haldi invitation', 'हल्दी का निमंत्रण'),
        text: n(
          'With love and turmeric,\nthe [Surname] family invites you to the\nHaldi ceremony of [Name]\n\n[Day, date] · [time]\n[Venue]\n\nDress code: shades of yellow',
          'हल्दी के रंग में रंगने के लिए\n[उपनाम] परिवार आपको\n[नाम] की हल्दी रस्म में\nसादर आमंत्रित करता है\n\n[दिन, दिनांक] · [समय]\n[स्थान]\n\nड्रेस कोड: पीला रंग',
        ),
      },
      {
        label: n('Short WhatsApp line', 'WhatsApp के लिए छोटा संदेश'),
        text: n(
          'Haldi lagao, rang jamao! 💛 Join us for [Name]’s haldi on [date] at [time], [venue]. Wear yellow!',
          'हल्दी लगाओ, रंग जमाओ! 💛 [नाम] की हल्दी में [दिनांक] को [समय] बजे [स्थान] पर ज़रूर आइए। पीले कपड़े पहनकर आइएगा!',
        ),
      },
    ],
    tips: [
      n('Send it only to the family and friends who will actually be at the ceremony; a separate haldi card keeps the main wedding invite clean.', 'हल्दी का कार्ड सिर्फ़ उन्हें भेजिए जो रस्म में आएँगे; अलग कार्ड से शादी का मुख्य निमंत्रण साफ़-सुथरा रहता है।'),
      n('Put the dress code on the card itself; guests read it before they open the website.', 'ड्रेस कोड कार्ड पर ही लिखिए; मेहमान वेबसाइट खोलने से पहले कार्ड पढ़ते हैं।'),
      n('Morning haldis start early: write the exact time and how long it runs, so guests can plan for the rest of the day.', 'सुबह की हल्दी जल्दी शुरू होती है: सही समय और कितनी देर चलेगी, यह लिखिए ताकि मेहमान बाक़ी दिन की योजना बना सकें।'),
    ],
  },

  mehendi: {
    aboutTitle: n('What happens at a mehndi', 'मेहंदी की रस्म में क्या होता है'),
    about: [
      n(
        'At the mehndi, henna artists draw designs on the bride’s hands and feet, and often on the hands of the women in the family. Many brides hide the groom’s name or initials in the pattern for him to find later. It is usually held a day or two before the wedding, in the afternoon or evening.',
        'मेहंदी में कलाकार दुल्हन के हाथों और पैरों पर, और अक्सर परिवार की महिलाओं के हाथों पर मेहंदी लगाते हैं। कई दुल्हनें डिज़ाइन में दूल्हे का नाम या पहला अक्षर छिपा देती हैं, जिसे बाद में दूल्हा ढूँढता है। यह रस्म आमतौर पर शादी से एक-दो दिन पहले दोपहर या शाम को होती है।',
      ),
      n(
        'A bride’s mehndi takes several hours, so the function is long and relaxed, with music, folk songs and food. In many families it is mostly a women’s function, while others turn it into a mixed party that runs into the sangeet.',
        'दुल्हन की मेहंदी में कई घंटे लगते हैं, इसलिए यह कार्यक्रम लंबा और आराम से चलता है — गाने, लोकगीत और खाना। कई परिवारों में यह ज़्यादातर महिलाओं का कार्यक्रम होता है, तो कुछ इसे सबके लिए पार्टी बना देते हैं जो संगीत तक चलती है।',
      ),
    ],
    wording: [
      {
        label: n('Mehndi invitation', 'मेहंदी का निमंत्रण'),
        text: n(
          'Come colour the evening with henna and songs!\nYou are invited to the\nMehndi ceremony of [Name]\n\n[Day, date] · from [time]\n[Venue]\n\nWith love, [Family names]',
          'मेहंदी की ख़ुशबू और गीतों की शाम में\nआप सादर आमंत्रित हैं\n[नाम] की मेहंदी रस्म\n\n[दिन, दिनांक] · [समय] से\n[स्थान]\n\nस्नेहाकांक्षी: [परिवार के नाम]',
        ),
      },
      {
        label: n('Short WhatsApp line', 'WhatsApp के लिए छोटा संदेश'),
        text: n(
          'Mehndi hai rachne wali! 🌿 Join us for [Name]’s mehndi on [date] from [time] at [venue].',
          'मेहंदी है रचने वाली! 🌿 [नाम] की मेहंदी में [दिनांक] को [समय] से [स्थान] पर आपका इंतज़ार है।',
        ),
      },
    ],
    tips: [
      n('Write “from [time]” rather than a fixed slot: guests drop in over the afternoon while the bride’s henna is being done.', 'तय समय की जगह “[समय] से” लिखिए: दुल्हन की मेहंदी लगते समय मेहमान दोपहर भर आते-जाते रहते हैं।'),
      n('If henna artists are there for guests too, say so on the invite; it is a big reason people come early.', 'अगर मेहमानों के लिए भी मेहंदी वाले होंगे तो निमंत्रण में लिखिए; लोग इसी वजह से जल्दी आते हैं।'),
      n('Green, mint and pastel dress codes photograph well against henna; add one if you want matching photos.', 'मेहंदी के साथ हरे, पुदीने और हल्के रंग फ़ोटो में अच्छे लगते हैं; एक जैसी फ़ोटो चाहिए तो ड्रेस कोड जोड़िए।'),
    ],
  },

  sangeet: {
    aboutTitle: n('What happens at a sangeet', 'संगीत संध्या में क्या होता है'),
    about: [
      n(
        'The sangeet is the music and dance night before the wedding. It began as an evening of women’s folk songs and dholak, and today is often a full stage show where both families perform rehearsed dances, followed by an open dance floor.',
        'संगीत शादी से पहले की नाच-गाने वाली शाम है। यह महिलाओं के लोकगीतों और ढोलक से शुरू हुआ था, और आज अक्सर एक पूरा मंच-कार्यक्रम होता है जिसमें दोनों परिवार तैयार किए हुए डांस करते हैं, फिर सबके लिए डांस फ़्लोर खुलता है।',
      ),
      n(
        'It is usually the biggest pre-wedding function after the reception, held one or two nights before the wedding, often combined with the mehndi or a cocktail evening.',
        'रिसेप्शन के बाद यह आमतौर पर सबसे बड़ा कार्यक्रम होता है, शादी से एक-दो रात पहले, और कई बार मेहंदी या कॉकटेल शाम के साथ।',
      ),
    ],
    wording: [
      {
        label: n('Sangeet invitation', 'संगीत का निमंत्रण'),
        text: n(
          'Dhol, dance and a lot of drama!\nJoin us for the Sangeet of\n[Name] & [Name]\n\n[Day, date] · [time] onwards\n[Venue]\n\nDress code: Indo-western glam',
          'ढोल, नाच और ढेर सारी मस्ती!\n[नाम] और [नाम] की\nसंगीत संध्या में\nआप सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [समय] से\n[स्थान]',
        ),
      },
      {
        label: n('Call for performers', 'परफ़ॉर्म करने वालों के लिए संदेश'),
        text: n(
          'Want to dance at the sangeet? Reply to the invite with your song and group by [date] so we can plan the running order.',
          'संगीत में डांस करना है? [दिनांक] तक निमंत्रण पर अपना गाना और ग्रुप बताइए, ताकि कार्यक्रम का क्रम बना सकें।',
        ),
      },
    ],
    tips: [
      n('Send the sangeet invite early to anyone you want on stage: rehearsals need two to three weeks.', 'जिन्हें मंच पर चाहते हैं उन्हें संगीत का निमंत्रण जल्दी भेजिए: रिहर्सल में दो-तीन हफ़्ते लगते हैं।'),
      n('A video invite with a song suits the sangeet better than a still card.', 'संगीत के लिए गाने वाला वीडियो निमंत्रण स्थिर कार्ड से ज़्यादा जँचता है।'),
      n('Give a dinner time as well as a start time; sangeets often run late.', 'शुरू होने के समय के साथ खाने का समय भी लिखिए; संगीत अक्सर देर तक चलता है।'),
    ],
  },

  'ring-ceremony': {
    aboutTitle: n('What happens at a ring ceremony', 'रिंग सेरेमनी में क्या होता है'),
    about: [
      n(
        'At the ring ceremony the couple exchange rings in front of both families, usually with a short puja or blessing, gifts between the families and a meal. It formally announces the match, and in many families the wedding date is shared with relatives here.',
        'रिंग सेरेमनी में दोनों परिवारों के सामने लड़का-लड़की अंगूठी बदलते हैं, अक्सर छोटी पूजा या आशीर्वाद, परिवारों के बीच उपहार और भोजन के साथ। इससे रिश्ता औपचारिक रूप से तय होता है, और कई परिवारों में यहीं रिश्तेदारों को शादी की तारीख़ बताई जाती है।',
      ),
      n(
        'It can be anything from a small family gathering at home to a hotel party with a few hundred guests, and it may be months before the wedding or just a day before.',
        'यह घर पर छोटे पारिवारिक मिलन से लेकर सैकड़ों मेहमानों वाली होटल पार्टी तक कुछ भी हो सकता है, और शादी से महीनों पहले या सिर्फ़ एक दिन पहले भी।',
      ),
    ],
    wording: [
      {
        label: n('Ring ceremony invitation', 'रिंग सेरेमनी का निमंत्रण'),
        text: n(
          'Mr & Mrs [Name]\nrequest the pleasure of your company\nat the Ring Ceremony of their son/daughter\n[Name] with [Name]\n\n[Day, date] · [time]\n[Venue]',
          'श्री एवं श्रीमती [नाम]\nअपने सुपुत्र/सुपुत्री\n[नाम] एवं [नाम] की\nरिंग सेरेमनी के शुभ अवसर पर\nआपकी उपस्थिति की कामना करते हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान]',
        ),
      },
    ],
    tips: [
      n('If the ring ceremony and wedding are close together, make them one invitation with two functions instead of two separate cards.', 'अगर रिंग सेरेमनी और शादी पास-पास हैं, तो दो कार्ड की जगह दो कार्यक्रमों वाला एक निमंत्रण बनाइए।'),
      n('Name both families on the card; the ring ceremony is often the first time relatives see them together.', 'कार्ड पर दोनों परिवारों के नाम लिखिए; अक्सर रिश्तेदार पहली बार रिंग सेरेमनी में ही दोनों को साथ देखते हैं।'),
      n('Add the couple’s photo if you have a pre-engagement shoot; it is one of the most shared invites in the family group.', 'अगर प्री-एंगेजमेंट शूट हुआ है तो जोड़े की फ़ोटो लगाइए; परिवार के ग्रुप में यह सबसे ज़्यादा शेयर होने वाला निमंत्रण होता है।'),
    ],
  },

  roka: {
    aboutTitle: n('What a roka is', 'रोका क्या है'),
    about: [
      n(
        'The roka is the first formal step once two families agree to the match, common in Punjabi and North Indian families. “Roka” means to stop: the families stop looking for other matches. Usually the families exchange gifts, sweets and shagun, the couple are blessed, and there is a small meal.',
        'रोका तब होता है जब दोनों परिवार रिश्ते के लिए हाँ कर देते हैं — यह पंजाबी और उत्तर भारतीय परिवारों में आम है। “रोका” का मतलब है रोकना: परिवार दूसरे रिश्ते देखना बंद कर देते हैं। आमतौर पर परिवार उपहार, मिठाई और शगुन देते हैं, जोड़े को आशीर्वाद मिलता है और छोटा-सा भोज होता है।',
      ),
      n(
        'It is usually small and close-family only, often arranged at short notice, which is why many families invite over WhatsApp rather than with printed cards.',
        'रोका आमतौर पर छोटा और सिर्फ़ क़रीबी परिवार के लिए होता है, अक्सर कम समय में तय होता है — इसीलिए कई परिवार छपे कार्ड की जगह WhatsApp पर बुलाते हैं।',
      ),
    ],
    wording: [
      {
        label: n('Roka invitation', 'रोके का निमंत्रण'),
        text: n(
          'With the blessings of Waheguru / the Almighty,\nthe [Surname] and [Surname] families\ninvite you to the Roka of\n[Name] & [Name]\n\n[Day, date] · [time]\n[Venue / home address]',
          'ईश्वर की कृपा से\n[उपनाम] एवं [उपनाम] परिवार\n[नाम] और [नाम] के\nरोके के शुभ अवसर पर\nआपको सादर आमंत्रित करते हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान / घर का पता]',
        ),
      },
      {
        label: n('Short WhatsApp line', 'WhatsApp के लिए छोटा संदेश'),
        text: n(
          'Rishta pakka! 🎉 [Name] & [Name]’s roka is on [date] at [time]. Please come and bless them. [Venue]',
          'रिश्ता पक्का! 🎉 [नाम] और [नाम] का रोका [दिनांक] को [समय] बजे है। आशीर्वाद देने ज़रूर आइए। [स्थान]',
        ),
      },
    ],
    tips: [
      n('A roka is often fixed a week or two ahead: a WhatsApp card or short video gets to everyone the same day.', 'रोका अक्सर एक-दो हफ़्ते पहले तय होता है: WhatsApp कार्ड या छोटा वीडियो सबके पास उसी दिन पहुँच जाता है।'),
      n('Keep the guest list to close family; the bigger engagement or wedding invite comes later.', 'मेहमान सिर्फ़ क़रीबी परिवार रखिए; बड़ी सगाई या शादी का निमंत्रण बाद में जाता है।'),
      n('If it is at home, add a map pin so relatives from out of town find the house.', 'अगर घर पर है तो नक्शे का पिन जोड़िए, ताकि बाहर से आने वाले रिश्तेदार घर ढूँढ सकें।'),
    ],
  },

  tilak: {
    aboutTitle: n('What a tilak ceremony is', 'तिलक समारोह क्या है'),
    about: [
      n(
        'At the tilak, the bride’s brother or male relatives visit the groom’s home and apply a tilak of kumkum and rice to his forehead, accepting him into the family. It is common in Uttar Pradesh, Bihar and other parts of North India, and is usually held a few days to a few weeks before the wedding.',
        'तिलक में दुल्हन के भाई या घर के पुरुष दूल्हे के घर जाकर उसके माथे पर रोली-चावल का तिलक लगाते हैं और उसे परिवार में स्वीकार करते हैं। यह उत्तर प्रदेश, बिहार और उत्तर भारत के दूसरे हिस्सों में आम है, और आमतौर पर शादी से कुछ दिन या कुछ हफ़्ते पहले होता है।',
      ),
      n(
        'The ceremony is hosted by the groom’s family, with a puja, gifts from the bride’s side, and a meal for the guests. Traditionally it was an all-male function, though many families now invite everyone.',
        'यह समारोह दूल्हे के परिवार की ओर से होता है — पूजा, लड़की वालों की ओर से उपहार और मेहमानों के लिए भोज। पहले इसमें सिर्फ़ पुरुष जाते थे, पर अब कई परिवार सबको बुलाते हैं।',
      ),
    ],
    wording: [
      {
        label: n('Tilak invitation', 'तिलक का निमंत्रण'),
        text: n(
          '|| Shri Ganeshay Namah ||\nWe request your gracious presence\nat the Tilak ceremony of our son\n[Name]\n\n[Day, date] · [time]\n[Venue]\n\nInviting: [Family names]',
          '|| श्री गणेशाय नमः ||\nहमारे सुपुत्र\nचि. [नाम]\nके शुभ तिलकोत्सव पर\nआप सपरिवार सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान]\n\nनिवेदक: [परिवार के नाम]',
        ),
      },
    ],
    tips: [
      n('The tilak invite comes from the groom’s family: write their names under “inviting” and the groom’s name prominently.', 'तिलक का निमंत्रण दूल्हे के परिवार की ओर से जाता है: “निवेदक” में उनके नाम और दूल्हे का नाम बड़ा लिखिए।'),
      n('Many families add the tilak as a function on the wedding invitation; the website then shows it in the schedule.', 'कई परिवार तिलक को शादी के निमंत्रण में एक कार्यक्रम की तरह जोड़ते हैं; वेबसाइट पर यह कार्यक्रम सूची में दिखता है।'),
      n('Hindi wording reads most naturally for a tilak card in UP and Bihar; switch the card language in one tap.', 'यूपी और बिहार में तिलक के कार्ड पर हिन्दी शब्द सबसे स्वाभाविक लगते हैं; कार्ड की भाषा एक टैप में बदलिए।'),
    ],
  },

  cocktail: {
    aboutTitle: n('What a wedding cocktail party is', 'शादी की कॉकटेल पार्टी क्या है'),
    about: [
      n(
        'The cocktail party is a newer, Western-style function: an evening of drinks, music and dancing, usually for friends and younger relatives. Some couples hold it the night before the wedding, others combine it with the sangeet, and many use it in place of a formal reception for friends.',
        'कॉकटेल पार्टी नया, पश्चिमी ढंग का कार्यक्रम है: ड्रिंक्स, संगीत और डांस की शाम, आमतौर पर दोस्तों और युवा रिश्तेदारों के लिए। कुछ जोड़े इसे शादी से पहले की रात रखते हैं, कुछ संगीत के साथ, और कई दोस्तों के लिए रिसेप्शन की जगह।',
      ),
      n(
        'Because it is the one function with alcohol, many families send it as a separate invitation to a smaller list.',
        'यह अकेला कार्यक्रम होता है जिसमें शराब परोसी जाती है, इसलिए कई परिवार इसका अलग निमंत्रण छोटी सूची को भेजते हैं।',
      ),
    ],
    wording: [
      {
        label: n('Cocktail invitation', 'कॉकटेल पार्टी का निमंत्रण'),
        text: n(
          'Cheers to love!\n[Name] & [Name]\ninvite you to a cocktail evening\n\n[Day, date] · [time] onwards\n[Venue]\n\nDress code: black tie / cocktail glam\nRSVP by [date]',
          'प्यार के नाम एक जाम!\n[नाम] और [नाम]\nआपको कॉकटेल शाम पर बुलाते हैं\n\n[दिन, दिनांक] · [समय] से\n[स्थान]\n\nड्रेस कोड: कॉकटेल ग्लैम\n[दिनांक] तक जवाब दें',
        ),
      },
    ],
    tips: [
      n('Ask for RSVPs: bar and catering for a cocktail are priced per head.', 'जवाब ज़रूर माँगिए: कॉकटेल का बार और खाना प्रति व्यक्ति के हिसाब से लगता है।'),
      n('Send it separately from the family invite if some elders won’t be invited.', 'अगर कुछ बड़ों को नहीं बुलाना है तो इसे परिवार वाले निमंत्रण से अलग भेजिए।'),
      n('Add parking or cab details on the website for a late-night venue.', 'देर रात वाली जगह के लिए वेबसाइट पर पार्किंग या कैब की जानकारी जोड़िए।'),
    ],
  },

  bachelorette: {
    aboutTitle: n('Planning a bachelorette', 'बैचलरेट पार्टी की योजना'),
    about: [
      n(
        'A bachelorette is a party for the bride-to-be, planned by her friends, cousins or sisters, a few weeks before the wedding. It can be a night out, a brunch, a spa day or a weekend trip to Goa, Jaipur or the hills.',
        'बैचलरेट पार्टी होने वाली दुल्हन के लिए होती है, जिसे उसकी सहेलियाँ, कज़िन या बहनें शादी से कुछ हफ़्ते पहले प्लान करती हैं। यह एक शाम की पार्टी, ब्रंच, स्पा डे या गोवा, जयपुर या पहाड़ों की वीकेंड ट्रिप हो सकती है।',
      ),
      n(
        'Since it is planned by friends, the invite usually comes from the “bride squad”, not the family, and often carries a theme, a dress code and how costs will be split.',
        'क्योंकि इसे दोस्त प्लान करते हैं, निमंत्रण परिवार की जगह “ब्राइड स्क्वॉड” की ओर से जाता है, और अक्सर इसमें थीम, ड्रेस कोड और ख़र्च कैसे बँटेगा, यह लिखा होता है।',
      ),
    ],
    wording: [
      {
        label: n('Bachelorette invite', 'बैचलरेट का निमंत्रण'),
        text: n(
          'Last fling before the ring! 💍\nJoin the squad to celebrate [Name]\n\n[Dates] · [City / venue]\nTheme: [theme]\n\nReply by [date] so we can book',
          'रिंग से पहले आख़िरी धमाल! 💍\n[नाम] के लिए स्क्वॉड के साथ जश्न मनाइए\n\n[तारीख़ें] · [शहर / जगह]\nथीम: [थीम]\n\nबुकिंग के लिए [दिनांक] तक जवाब दें',
        ),
      },
    ],
    tips: [
      n('For a trip, put the day-by-day plan, stay and approximate cost per person on the website so no one has to ask.', 'ट्रिप है तो वेबसाइट पर दिन-ब-दिन प्लान, ठहरने की जगह और प्रति व्यक्ति अनुमानित ख़र्च लिखिए, ताकि किसी को पूछना न पड़े।'),
      n('Set an RSVP deadline before you book anything that needs a headcount.', 'गिनती वाली कोई भी बुकिंग करने से पहले जवाब की आख़िरी तारीख़ तय कीजिए।'),
      n('Share the link in the squad’s group, not the family one, if it is a surprise.', 'अगर सरप्राइज़ है, तो लिंक स्क्वॉड के ग्रुप में भेजिए, परिवार वाले में नहीं।'),
    ],
  },

  reception: {
    aboutTitle: n('What a wedding reception is', 'रिसेप्शन क्या है'),
    about: [
      n(
        'The reception is the first time the married couple are presented together to the wider circle: relatives, colleagues, neighbours and family friends. It is usually hosted by the groom’s family after the wedding, though some families hold it on the wedding day itself or the bride’s side hosts their own.',
        'रिसेप्शन में नवविवाहित जोड़ा पहली बार एक साथ बड़े दायरे से मिलता है — रिश्तेदार, साथ काम करने वाले, पड़ोसी और पारिवारिक मित्र। यह आमतौर पर शादी के बाद दूल्हे के परिवार की ओर से होता है, हालाँकि कुछ परिवार इसे शादी वाले दिन ही रखते हैं या लड़की वाले अपना अलग रखते हैं।',
      ),
      n(
        'It is often the largest function by guest count, with a stage where guests greet the couple and give gifts, followed by dinner.',
        'मेहमानों की गिनती में यह अक्सर सबसे बड़ा कार्यक्रम होता है — मंच पर मेहमान जोड़े से मिलते हैं, उपहार देते हैं, फिर भोज होता है।',
      ),
    ],
    wording: [
      {
        label: n('Reception invitation', 'रिसेप्शन का निमंत्रण'),
        text: n(
          'Mr & Mrs [Name]\nrequest the pleasure of your company\nat the wedding reception of their son\n[Name] with [Name]\n\n[Day, date] · [time] onwards\n[Venue]\n\nDinner to follow',
          'श्री एवं श्रीमती [नाम]\nअपने सुपुत्र चि. [नाम] एवं\nसौ. [नाम] के\nशुभ विवाह के उपलक्ष्य में आयोजित\nप्रीतिभोज में आप सपरिवार आमंत्रित हैं\n\n[दिन, दिनांक] · [समय] से\n[स्थान]',
        ),
      },
    ],
    tips: [
      n('Colleagues and neighbours often get only the reception invite; make a separate reception card for them, in the same design as the wedding set.', 'साथ काम करने वालों और पड़ोसियों को अक्सर सिर्फ़ रिसेप्शन का निमंत्रण जाता है; उनके लिए शादी वाले डिज़ाइन में ही अलग रिसेप्शन कार्ड बनाइए।'),
      n('Give a “from” time: guests arrive over two or three hours.', '“से” वाला समय लिखिए: मेहमान दो-तीन घंटे में आते रहते हैं।'),
      n('In Hindi, a reception is often called a “preetibhoj” on cards; use whichever word your guests expect.', 'हिन्दी कार्डों पर रिसेप्शन को अक्सर “प्रीतिभोज” लिखा जाता है; जो शब्द आपके मेहमान समझें वही लिखिए।'),
    ],
  },

  engagement: {
    aboutTitle: n('Engagement, sagai, roka: what’s the difference?', 'सगाई, रोका, रिंग सेरेमनी: क्या फ़र्क़ है?'),
    about: [
      n(
        'Families use different names for the same step. Roka is the first, smaller ceremony where the match is fixed. Sagai or engagement is the formal ceremony, usually with a ring exchange, gifts and a larger guest list. Some families do only one of them; others hold both months apart.',
        'अलग-अलग परिवार एक ही रस्म को अलग नाम देते हैं। रोका पहली, छोटी रस्म है जिसमें रिश्ता तय होता है। सगाई या एंगेजमेंट औपचारिक समारोह है, आमतौर पर अंगूठी बदलने, उपहार और ज़्यादा मेहमानों के साथ। कुछ परिवार इनमें से एक ही करते हैं, कुछ महीनों के अंतर पर दोनों।',
      ),
      n(
        'Regional names differ too: nischayathartham in Tamil Nadu, sakharpuda in Maharashtra, misri among Sindhi families and mangni in many Hindi-speaking homes.',
        'इलाक़े के हिसाब से नाम भी बदलते हैं: तमिलनाडु में निश्चयतार्थम, महाराष्ट्र में साखरपुडा, सिंधी परिवारों में मिसरी और कई हिन्दी भाषी घरों में मँगनी।',
      ),
    ],
    wording: [
      {
        label: n('Engagement invitation', 'सगाई का निमंत्रण'),
        text: n(
          'With the blessings of our elders\nwe joyfully invite you to the engagement of\n[Name]\n(son of Mr & Mrs [Name])\nwith\n[Name]\n(daughter of Mr & Mrs [Name])\n\n[Day, date] · [time]\n[Venue]',
          'बड़ों के आशीर्वाद से\nचि. [नाम]\n(सुपुत्र श्री एवं श्रीमती [नाम])\nएवं\nआयु. [नाम]\n(सुपुत्री श्री एवं श्रीमती [नाम])\nकी सगाई के शुभ अवसर पर\nआप सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान]',
        ),
      },
    ],
    tips: [
      n('Use the name your family uses (sagai, mangni, engagement) in the card heading; guests recognise it instantly.', 'कार्ड के शीर्षक में वही नाम लिखिए जो आपका परिवार कहता है — सगाई, मँगनी या एंगेजमेंट; मेहमान तुरंत पहचान लेते हैं।'),
      n('If the wedding date is already fixed, add a save-the-date line at the bottom of the engagement invite.', 'अगर शादी की तारीख़ तय हो चुकी है, तो सगाई के निमंत्रण के नीचे “शादी की तारीख़ याद रखें” वाली पंक्ति जोड़िए।'),
      n('Both families can co-host: list both sets of parents so each side’s relatives feel invited.', 'दोनों परिवार साथ बुला सकते हैं: दोनों ओर के माता-पिता के नाम लिखिए, ताकि दोनों तरफ़ के रिश्तेदारों को निमंत्रण अपना लगे।'),
    ],
  },
};

/** Every occasion with a landing page has a guide: wedding functions above, the rest by file. */
export const OCCASION_GUIDES: Partial<Record<OccasionWithPage, OccasionGuide>> = { ...BASE_GUIDES, ...MORE_GUIDES, ...CEREMONY_GUIDES, ...FESTIVAL_GUIDES };
