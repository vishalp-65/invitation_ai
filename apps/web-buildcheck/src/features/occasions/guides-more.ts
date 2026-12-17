import type { L } from './content';
import type { OccasionGuide } from './guides';
import type { OccasionWithPage } from './routes';

/*
 * Guides for the most-searched occasions that had none (their pages were mostly shared text).
 * Same rules as guides.ts: hedge customs ("in many families"), English and Hindi side by side,
 * wording people can copy as is with [placeholders].
 */

const n = (en: string, hi: string): L => ({ en, hi });

export const MORE_GUIDES: Partial<Record<OccasionWithPage, OccasionGuide>> = {
  wedding: {
    aboutTitle: n('What a wedding invitation needs to say', 'शादी के निमंत्रण में क्या लिखें'),
    about: [
      n(
        'A wedding card names the couple and their parents, the main ceremony with date, muhurat or time and venue, and who is inviting. Many families open with a blessing such as Shri Ganeshaya Namah, Ik Onkar or Bismillah, and add grandparents’ names as a mark of respect.',
        'शादी के कार्ड में दूल्हा-दुल्हन और उनके माता-पिता के नाम, मुख्य रस्म की तारीख़, मुहूर्त या समय और स्थान, और निमंत्रण देने वालों के नाम होते हैं। कई परिवार श्री गणेशाय नमः, इक ओंकार या बिस्मिल्लाह जैसे मंगल वचन से शुरू करते हैं और सम्मान में दादा-दादी के नाम भी जोड़ते हैं।',
      ),
      n(
        'Most Indian weddings have several functions: haldi, mehendi, sangeet, the wedding and a reception. One invitation can list all of them, each with its own time, venue and dress code, and personal guest links can show each guest only the functions they are invited to.',
        'ज़्यादातर भारतीय शादियों में कई कार्यक्रम होते हैं: हल्दी, मेहंदी, संगीत, शादी और रिसेप्शन। एक ही निमंत्रण में सब लिखे जा सकते हैं, हर एक का अपना समय, स्थान और ड्रेस कोड, और मेहमानों के निजी लिंक से हर मेहमान को सिर्फ़ वही कार्यक्रम दिखते हैं जिनमें उन्हें बुलाया गया है।',
      ),
    ],
    wording: [
      {
        label: n('Traditional wording', 'पारंपरिक शब्द'),
        text: n(
          '|| Shri Ganeshaya Namah ||\n\nMr. & Mrs. [Father’s name] [Surname]\nrequest the pleasure of your company\nat the wedding of their son\n[Groom]\nwith\n[Bride]\n(daughter of Mr. & Mrs. [Name])\n\n[Day, date] · [muhurat / time]\n[Venue, city]',
          '|| श्री गणेशाय नमः ||\n\nश्रीमती एवं श्री [पिता का नाम] [उपनाम]\nअपने सुपुत्र\n[दूल्हे का नाम]\nका शुभ विवाह\n[दुल्हन का नाम]\n(सुपुत्री श्रीमती एवं श्री [नाम])\nके साथ होना तय हुआ है।\nआप सपरिवार सादर आमंत्रित हैं।\n\n[दिन, दिनांक] · [मुहूर्त / समय]\n[स्थान, शहर]',
        ),
      },
      {
        label: n('Short WhatsApp message', 'छोटा WhatsApp संदेश'),
        text: n(
          'We are getting married! 💍\n[Bride] & [Groom]\n[Date] · [City]\nAll the details, venue map and RSVP: [link]',
          'हमारी शादी है! 💍\n[दुल्हन] और [दूल्हा]\n[तारीख़] · [शहर]\nपूरी जानकारी, स्थान का नक्शा और RSVP: [लिंक]',
        ),
      },
    ],
    tips: [
      n('Send a save-the-date 2–3 months ahead for guests who travel, and the full invitation 4–6 weeks before.', 'बाहर से आने वाले मेहमानों को 2–3 महीने पहले सेव-द-डेट भेजें, और पूरा निमंत्रण 4–6 हफ़्ते पहले।'),
      n('Ask parents to check spellings of every name before you share: it is the most common reason cards are remade.', 'शेयर करने से पहले हर नाम की स्पेलिंग माता-पिता से जँचवा लें: कार्ड दोबारा बनने की सबसे आम वजह यही है।'),
      n('Put the venue map link on the website rather than the card, so the card stays clean and the map stays tappable.', 'स्थान के नक्शे का लिंक कार्ड पर नहीं, वेबसाइट पर रखें: कार्ड साफ़ रहता है और नक्शा एक टैप में खुलता है।'),
      n('Ask for RSVPs by a date about two weeks before the wedding, so caterers get a firm headcount.', 'शादी से लगभग दो हफ़्ते पहले तक RSVP माँगें, ताकि खाने वालों की पक्की गिनती मिल सके।'),
    ],
  },

  'griha-pravesh': {
    aboutTitle: n('What happens at a griha pravesh', 'गृह प्रवेश में क्या होता है'),
    about: [
      n(
        'Griha pravesh is the first formal entry into a new home. In many families it is done on a muhurat chosen by a priest, with a Vastu or Ganesh puja and havan; the lady of the house often enters first, and milk is boiled until it overflows as a sign of plenty.',
        'गृह प्रवेश नए घर में पहला विधिवत प्रवेश है। कई परिवारों में यह पंडित जी के बताए मुहूर्त पर होता है, वास्तु या गणेश पूजा और हवन के साथ; अक्सर घर की लक्ष्मी पहले प्रवेश करती हैं, और समृद्धि के प्रतीक के रूप में दूध उबालकर उफ़नने दिया जाता है।',
      ),
      n(
        'Guests usually come for the puja and stay for lunch or dinner. A good invitation gives the full new address, a map pin (new buildings are hard to find) and the puja time, since the muhurat is often early in the morning.',
        'मेहमान आमतौर पर पूजा में आते हैं और भोजन करके जाते हैं। अच्छे निमंत्रण में नए घर का पूरा पता, नक्शे का पिन (नई इमारतें ढूँढना मुश्किल होता है) और पूजा का समय होना चाहिए, क्योंकि मुहूर्त अक्सर सुबह जल्दी होता है।',
      ),
    ],
    wording: [
      {
        label: n('Griha pravesh invitation', 'गृह प्रवेश का निमंत्रण'),
        text: n(
          'With the blessings of the Almighty,\nwe invite you to the Griha Pravesh\nof our new home\n\n[Day, date]\nPuja: [time] · Lunch: [time]\n\n[Flat / house no., building, area, city]\n\n[Family name] family',
          'ईश्वर की कृपा से\nहमारे नए घर के\nगृह प्रवेश में\nआप सपरिवार सादर आमंत्रित हैं\n\n[दिन, दिनांक]\nपूजा: [समय] · भोजन: [समय]\n\n[मकान नं., इमारत, क्षेत्र, शहर]\n\n[परिवार का नाम] परिवार',
        ),
      },
      {
        label: n('WhatsApp message', 'WhatsApp संदेश'),
        text: n('We’ve moved in! 🏡 Join us for the griha pravesh puja on [date] at [time]. New address and map: [link]', 'हमने नया घर लिया है! 🏡 [तारीख़] को [समय] बजे गृह प्रवेश पूजा में ज़रूर आइए। नया पता और नक्शा: [लिंक]'),
      },
    ],
    tips: [
      n('Share a map pin, not just the address: delivery apps and cabs often don’t know new societies yet.', 'सिर्फ़ पता नहीं, नक्शे का पिन भेजें: नई सोसाइटी अक्सर कैब और डिलीवरी ऐप में नहीं होतीं।'),
      n('Mention parking or the tower and gate number for large complexes.', 'बड़ी सोसाइटी में पार्किंग, टावर और गेट नंबर ज़रूर लिखें।'),
      n('If the muhurat is very early, invite most guests for the meal time instead.', 'मुहूर्त बहुत सुबह हो तो ज़्यादातर मेहमानों को भोजन के समय बुलाएँ।'),
    ],
  },

  birthday: {
    aboutTitle: n('What to put on a birthday invitation', 'जन्मदिन के निमंत्रण में क्या लिखें'),
    about: [
      n(
        'A birthday invitation needs the name and age (for children), the date and time, the venue and who to reply to. A theme, dress code or “no gifts please” line goes near the end.',
        'जन्मदिन के निमंत्रण में नाम और उम्र (बच्चों के लिए), तारीख़ और समय, स्थान और किसे जवाब देना है, यह होना चाहिए। थीम, ड्रेस कोड या “उपहार न लाएँ” जैसी बात आख़िर में लिखें।',
      ),
      n(
        'For children’s parties, parents want an end time too, so they can plan pick-up. For milestone birthdays (50th, 60th, 75th) families often add a short line about the person and a puja or dinner.',
        'बच्चों की पार्टी में माता-पिता को ख़त्म होने का समय भी चाहिए, ताकि वे लेने आ सकें। ख़ास जन्मदिनों (50वाँ, 60वाँ, 75वाँ) पर परिवार अक्सर उस व्यक्ति के बारे में एक पंक्ति और पूजा या रात्रिभोज जोड़ते हैं।',
      ),
    ],
    wording: [
      {
        label: n('Kid’s birthday', 'बच्चे का जन्मदिन'),
        text: n(
          '[Name] is turning [age]! 🎈\nCome celebrate with cake, games and fun\n\n[Day, date] · [start]–[end]\n[Venue]\n\nPlease reply by [date] to [parent’s name]',
          '[नाम] [उम्र] साल का हो रहा है! 🎈\nकेक, खेल और मस्ती के साथ जश्न मनाने आइए\n\n[दिन, दिनांक] · [शुरू]–[ख़त्म]\n[स्थान]\n\nकृपया [तारीख़] तक [अभिभावक का नाम] को बताएँ',
        ),
      },
      {
        label: n('60th birthday', '60वाँ जन्मदिन'),
        text: n(
          'Sixty years of love and laughter\nJoin us to celebrate\n[Name]’s 60th birthday\n\n[Day, date] · [time]\n[Venue]\n\nWith love, [family]',
          'साठ बरस का प्यार और मुस्कान\n[नाम] का 60वाँ जन्मदिन\nमनाने आप सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान]\n\nसस्नेह, [परिवार]',
        ),
      },
    ],
    tips: [
      n('Send it 2–3 weeks ahead; for weekend parties, people plan the week before.', '2–3 हफ़्ते पहले भेजें; वीकेंड पार्टी के लिए लोग एक हफ़्ते पहले योजना बनाते हैं।'),
      n('A short video invite with the child’s photo gets far more replies in WhatsApp groups than a plain image.', 'बच्चे की फ़ोटो वाला छोटा वीडियो निमंत्रण WhatsApp ग्रुप में सादी तस्वीर से कहीं ज़्यादा जवाब लाता है।'),
      n('Ask about food allergies in the RSVP if you are serving children.', 'बच्चों के लिए खाना हो तो RSVP में एलर्जी के बारे में पूछ लें।'),
    ],
  },

  mundan: {
    aboutTitle: n('What happens at a mundan', 'मुंडन संस्कार में क्या होता है'),
    about: [
      n(
        'Mundan (chudakarana) is the child’s first haircut, one of the sixteen samskaras. In many families it is done in the first, third or fifth year, at home, a temple or a pilgrimage place, on a muhurat chosen by a priest.',
        'मुंडन (चूड़ाकर्म) बच्चे के पहले बाल उतारने का संस्कार है, सोलह संस्कारों में से एक। कई परिवारों में यह पहले, तीसरे या पाँचवें साल में घर, मंदिर या तीर्थ पर, पंडित जी के बताए मुहूर्त पर होता है।',
      ),
      n(
        'The ceremony is short; guests usually come for the puja and the meal after. If it is held at a temple away from home, give clear directions and the time to reach.',
        'संस्कार छोटा होता है; मेहमान आमतौर पर पूजा और उसके बाद भोजन के लिए आते हैं। अगर यह घर से दूर किसी मंदिर में हो, तो रास्ता और पहुँचने का समय साफ़ लिखें।',
      ),
    ],
    wording: [
      {
        label: n('Mundan invitation', 'मुंडन का निमंत्रण'),
        text: n(
          'With the blessings of our elders,\nwe invite you to the\nMundan ceremony of our son / daughter\n[Child’s name]\n\n[Day, date] · [muhurat]\n[Temple / venue]\nFollowed by lunch\n\n[Parents’ names]',
          'बड़ों के आशीर्वाद से\nहमारे सुपुत्र / सुपुत्री\n[बच्चे का नाम]\nके मुंडन संस्कार में\nआप सपरिवार सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [मुहूर्त]\n[मंदिर / स्थान]\nतत्पश्चात भोजन\n\n[माता-पिता के नाम]',
        ),
      },
    ],
    tips: [
      n('Keep the guest list small and the timing tight: toddlers get tired quickly.', 'मेहमान कम और समय छोटा रखें: छोटे बच्चे जल्दी थक जाते हैं।'),
      n('For a temple mundan, add the temple’s map pin and parking details.', 'मंदिर में मुंडन हो तो मंदिर का नक्शा पिन और पार्किंग की जानकारी जोड़ें।'),
      n('A photo of the child on the card makes it feel personal; you can change it after the ceremony for a thank-you message.', 'कार्ड पर बच्चे की फ़ोटो उसे अपना बनाती है; संस्कार के बाद धन्यवाद संदेश के लिए फ़ोटो बदल सकते हैं।'),
    ],
  },

  'naming-ceremony': {
    aboutTitle: n('What happens at a naming ceremony', 'नामकरण संस्कार में क्या होता है'),
    about: [
      n(
        'The naming ceremony (namkaran, barsa or palna) is when a baby’s name is announced to the family. In many families it falls on the 11th or 12th day after birth or a muhurat soon after; the name is whispered in the baby’s ear and the baby is placed in a decorated cradle.',
        'नामकरण संस्कार (नामकरण, बरसा या पालना) में बच्चे का नाम परिवार के सामने रखा जाता है। कई परिवारों में यह जन्म के 11वें या 12वें दिन या उसके बाद किसी मुहूर्त पर होता है; बच्चे के कान में नाम बोला जाता है और उसे सजे हुए पालने में रखा जाता है।',
      ),
      n(
        'Many parents keep the name a surprise until the day, so the invitation often says “Baby of [parents]” and the name is shared after the ceremony.',
        'कई माता-पिता नाम को उस दिन तक राज़ रखते हैं, इसलिए निमंत्रण में अक्सर “[माता-पिता] का लाडला / की लाडली” लिखा जाता है और नाम संस्कार के बाद बताया जाता है।',
      ),
    ],
    wording: [
      {
        label: n('Naming ceremony invitation', 'नामकरण का निमंत्रण'),
        text: n(
          'Our little one is ready for a name!\nJoin us for the Naamkaran ceremony\nof the baby of\n[Mother] & [Father]\n\n[Day, date] · [time]\n[Venue]',
          'हमारे नन्हे मेहमान का नाम रखने का समय आ गया है!\n[माँ] और [पिता]\nके लाडले / लाडली के\nनामकरण संस्कार में\nआप सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान]',
        ),
      },
    ],
    tips: [
      n('Ask guests not to visit if they are unwell: newborns catch colds easily.', 'मेहमानों से कहें कि तबीयत ठीक न हो तो न आएँ: नवजात को जल्दी सर्दी लगती है।'),
      n('Keep it short and at the baby’s best time of day, usually late morning.', 'कार्यक्रम छोटा रखें और बच्चे के अच्छे समय पर, आमतौर पर देर सुबह।'),
      n('After the ceremony, update the website with the name and a photo for family who could not come.', 'संस्कार के बाद जो नहीं आ सके उनके लिए वेबसाइट पर नाम और फ़ोटो डाल दें।'),
    ],
  },

  'baby-shower': {
    aboutTitle: n('What happens at a godh bharai', 'गोद भराई में क्या होता है'),
    about: [
      n(
        'A baby shower (godh bharai, seemantham, valaikaappu or shaad) celebrates the mother-to-be, usually in the seventh or eighth month. Women of the family fill her lap with fruit, sweets and gifts and bless her and the baby.',
        'गोद भराई (सीमंतम, वलैकाप्पु या साध) होने वाली माँ के लिए उत्सव है, आमतौर पर सातवें या आठवें महीने में। परिवार की महिलाएँ उसकी गोद फल, मिठाई और उपहारों से भरती हैं और माँ व बच्चे को आशीर्वाद देती हैं।',
      ),
      n(
        'Many families keep it to women relatives and friends, in the daytime, with games and lunch. The invitation usually comes from the mother-to-be’s mother or mother-in-law.',
        'कई परिवार इसे महिला रिश्तेदारों और सहेलियों तक, दिन में, खेल और भोजन के साथ रखते हैं। निमंत्रण आमतौर पर होने वाली माँ की माँ या सास की ओर से जाता है।',
      ),
    ],
    wording: [
      {
        label: n('Godh bharai invitation', 'गोद भराई का निमंत्रण'),
        text: n(
          'A little one is on the way!\nPlease join us for the Godh Bharai of\n[Mother-to-be’s name]\n\n[Day, date] · [time]\n[Venue]\n\nWith love, [host’s name]',
          'घर में नन्हे मेहमान के आने की ख़ुशी में\n[होने वाली माँ का नाम]\nकी गोद भराई में\nआप सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान]\n\nसस्नेह, [आमंत्रित करने वाले का नाम]',
        ),
      },
    ],
    tips: [
      n('Choose a venue with comfortable seating and a short walk from parking for the mother-to-be.', 'ऐसी जगह चुनें जहाँ बैठने की आरामदायक व्यवस्था हो और होने वाली माँ को पार्किंग से ज़्यादा न चलना पड़े।'),
      n('Keep it to 2–3 hours, in the afternoon.', 'कार्यक्रम दोपहर में 2–3 घंटे का रखें।'),
      n('If you have a gift list, put it on the website rather than the card.', 'उपहारों की सूची हो तो कार्ड के बजाय वेबसाइट पर रखें।'),
    ],
  },

  anniversary: {
    aboutTitle: n('Celebrating a wedding anniversary', 'शादी की सालगिरह का जश्न'),
    about: [
      n(
        'Milestone anniversaries (25th silver, 50th golden) are often hosted by the children as a surprise, with a puja, renewal of vows or a dinner. The invitation names the couple, the years together and who is hosting.',
        'ख़ास सालगिरह (25वीं रजत, 50वीं स्वर्ण) अक्सर बच्चे सरप्राइज़ के रूप में मनाते हैं, पूजा, वचनों को दोहराने या रात्रिभोज के साथ। निमंत्रण में दंपती के नाम, साथ के साल और आयोजक के नाम होते हैं।',
      ),
      n(
        'A website with old photos and a wishes wall lets relatives who can’t come send blessings, which the couple can read on the day.',
        'पुरानी तस्वीरों और शुभकामना दीवार वाली वेबसाइट से जो रिश्तेदार नहीं आ सकते वे भी आशीर्वाद भेज सकते हैं, जिन्हें दंपती उसी दिन पढ़ सकते हैं।',
      ),
    ],
    wording: [
      {
        label: n('25th anniversary', '25वीं सालगिरह'),
        text: n(
          '25 years of togetherness\nPlease join us to celebrate the\nSilver Wedding Anniversary of\n[Wife] & [Husband]\n\n[Day, date] · [time]\n[Venue]\n\nHosted by [children’s names]',
          'साथ के 25 बरस\n[पत्नी] और [पति]\nकी रजत जयंती (25वीं सालगिरह)\nके उत्सव में आप सादर आमंत्रित हैं\n\n[दिन, दिनांक] · [समय]\n[स्थान]\n\nआयोजक: [बच्चों के नाम]',
        ),
      },
    ],
    tips: [
      n('If it is a surprise, share the invitation in a group the couple is not in, and say so in the message.', 'सरप्राइज़ हो तो निमंत्रण ऐसे ग्रुप में भेजें जिसमें दंपती न हों, और संदेश में यह बता दें।'),
      n('Collect old photos from relatives for a slideshow or the website gallery.', 'स्लाइडशो या वेबसाइट गैलरी के लिए रिश्तेदारों से पुरानी तस्वीरें इकट्ठा करें।'),
      n('Mention the wedding year on the card: guests love the “since 1999” detail.', 'कार्ड पर शादी का साल लिखें: मेहमानों को “1999 से साथ” जैसी बात अच्छी लगती है।'),
    ],
  },

  puja: {
    aboutTitle: n('Inviting guests to a puja', 'पूजा में मेहमानों को बुलाना'),
    about: [
      n(
        'Home pujas such as Satyanarayan katha, Lakshmi puja or a havan are usually held on an auspicious day, followed by aarti and prasad. Guests want to know when the puja starts and when prasad or a meal will be served.',
        'घर की पूजा जैसे सत्यनारायण कथा, लक्ष्मी पूजा या हवन आमतौर पर किसी शुभ दिन होती है, उसके बाद आरती और प्रसाद। मेहमान जानना चाहते हैं कि पूजा कब शुरू होगी और प्रसाद या भोजन कब होगा।',
      ),
      n(
        'Because pujas are informal, a short WhatsApp video or card with the time and a map works better than a long letter.',
        'पूजा घरेलू कार्यक्रम है, इसलिए समय और नक्शे वाला छोटा WhatsApp वीडियो या कार्ड लंबे पत्र से बेहतर काम करता है।',
      ),
    ],
    wording: [
      {
        label: n('Puja invitation', 'पूजा का निमंत्रण'),
        text: n(
          'With the blessings of the Almighty,\nwe are holding a [Satyanarayan katha / puja]\nat our home and invite you with family\n\n[Day, date]\nPuja: [time] · Aarti & prasad: [time]\n\n[Address]\n\n[Family name] family',
          'ईश्वर की कृपा से\nहमारे निवास पर\n[सत्यनारायण कथा / पूजा]\nका आयोजन किया गया है।\nआप सपरिवार सादर आमंत्रित हैं।\n\n[दिन, दिनांक]\nपूजा: [समय] · आरती एवं प्रसाद: [समय]\n\n[पता]\n\n[परिवार का नाम] परिवार',
        ),
      },
    ],
    tips: [
      n('Give the aarti time as well as the start: many guests come only for aarti and prasad.', 'शुरू होने के साथ आरती का समय भी लिखें: कई मेहमान सिर्फ़ आरती और प्रसाद के लिए आते हैं।'),
      n('Send it about a week before; a reminder on the morning of the puja helps.', 'लगभग एक हफ़्ते पहले भेजें; पूजा वाले दिन सुबह एक याद दिलाना काम आता है।'),
      n('Mention if guests should bring anything, or if it is a vegetarian, no-onion-garlic meal.', 'अगर मेहमानों को कुछ लाना है, या भोजन बिना प्याज़-लहसुन का है, तो लिख दें।'),
    ],
  },
};
