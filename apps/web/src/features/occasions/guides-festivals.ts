import type { L } from './content';
import type { OccasionGuide } from './guides';
import type { OccasionWithPage } from './routes';

/*
 * Guides for festivals, holidays and trips. Same rules as guides.ts: hedge customs ("in many
 * families"), English and Hindi side by side, wording people can copy with [placeholders]. Never
 * give a festival's date for a year: most follow the lunar calendar and regions differ.
 */

const n = (en: string, hi: string): L => ({ en, hi });

export const FESTIVAL_GUIDES: Partial<Record<OccasionWithPage, OccasionGuide>> = {
  diwali: {
    aboutTitle: n('What to write in a Diwali card', 'दीपावली के कार्ड में क्या लिखें'),
    about: [
      n(
        'Diwali is celebrated over five days, from Dhanteras to Bhai Dooj, with Lakshmi puja on the main evening. A greeting card usually wishes light, health and prosperity, and is signed by the whole family rather than one person.',
        'दीपावली धनतेरस से भाई दूज तक पाँच दिन मनाई जाती है, और मुख्य शाम को लक्ष्मी पूजन होता है। बधाई कार्ड में आमतौर पर प्रकाश, स्वास्थ्य और समृद्धि की कामना होती है, और वह एक व्यक्ति नहीं, पूरे परिवार की ओर से होता है।',
      ),
      n(
        'Businesses send Diwali cards too, to customers and staff. Those read better when they thank people for the year and leave offers for another message. For a card party or a Diwali dinner at home, choose the party invitation instead and add a time.',
        'कारोबारी भी ग्राहकों और कर्मचारियों को दीपावली कार्ड भेजते हैं। उनमें साल भर के साथ का धन्यवाद अच्छा लगता है; ऑफ़र किसी और संदेश में रखिए। घर पर ताश पार्टी या दीपावली का भोजन हो, तो बधाई कार्ड की जगह पार्टी का निमंत्रण चुनिए और समय लिखिए।',
      ),
    ],
    wording: [
      { label: n('Family greeting', 'परिवार की ओर से'), text: n('May every diya you light bring\nhealth, peace and good news to your home.\nHappy Diwali!\n\nWith love from the [Surname] family', 'दीपों का यह पर्व आपके घर में\nसुख, शांति और समृद्धि लाए।\nशुभ दीपावली!\n\n[उपनाम] परिवार की ओर से') },
      { label: n('To customers', 'ग्राहकों के लिए'), text: n('Thank you for trusting us this year.\nWishing you and your family a bright and prosperous Diwali.\n\n[Business name]', 'इस वर्ष हम पर विश्वास बनाए रखने के लिए धन्यवाद।\nआपको और आपके परिवार को दीपावली की हार्दिक शुभकामनाएँ।\n\n[प्रतिष्ठान का नाम]') },
    ],
    tips: [
      n('Send it on the morning of Diwali or the evening before: by night, phones are full of forwards.', 'कार्ड दीपावली की सुबह या एक शाम पहले भेजिए; रात तक फ़ोन फ़ॉरवर्ड से भर जाते हैं।'),
      n('In some business communities the new accounting year starts the next day, so “Saal Mubarak” or “Nutan Varshabhinandan” can be added for Gujarati friends.', 'कई व्यापारी परिवारों में अगले दिन नया बही-खाता साल शुरू होता है, इसलिए गुजराती मित्रों के लिए “साल मुबारक” या “नूतन वर्षाभिनंदन” जोड़ सकते हैं।'),
    ],
  },

  holi: {
    aboutTitle: n('Holi wishes and Holi party invitations', 'होली की बधाई और होली मिलन का निमंत्रण'),
    about: [
      n(
        'Holi has two parts: Holika Dahan, the bonfire in the evening, and Dhulandi or Rangwali Holi the next morning, when everyone plays with colour. A greeting works for both days. A party invitation should say clearly which one it is for.',
        'होली के दो हिस्से हैं: शाम को होलिका दहन, और अगली सुबह धुलेंडी या रंगवाली होली। बधाई कार्ड दोनों दिनों के लिए चलता है, पर पार्टी के निमंत्रण में साफ़ लिखिए कि बुलावा किस दिन का है।',
      ),
      n(
        'Many housing societies and offices hold a Holi Milan a few days later, with dry colour, songs and gujiya. It is a gathering rather than a colour fight, so guests come dressed normally. Mention it, or half of them will arrive in old clothes.',
        'कई सोसाइटी और दफ़्तर कुछ दिन बाद होली मिलन रखते हैं, जिसमें सूखा गुलाल, गीत और गुजिया होती है। यह रंग खेलने से ज़्यादा मिलने का कार्यक्रम है, इसलिए मेहमान सामान्य कपड़ों में आते हैं। यह बात कार्ड पर लिख दीजिए।',
      ),
    ],
    wording: [
      { label: n('Greeting', 'बधाई'), text: n('Burn the old worries tonight,\nand fill tomorrow with colour.\nHappy Holi from all of us at home!\n\n[Family name]', 'बुरा न मानो, होली है!\nरंगों का यह त्योहार आपके जीवन में\nप्रेम और उमंग भर दे।\nहोली की हार्दिक बधाई!\n\n[परिवार का नाम]') },
      { label: n('Holi party', 'होली पार्टी'), text: n('Colours, thandai and zero excuses!\nHoli at ours: [date], [time] to [time]\n[Terrace / garden, address]\nWear white you can say goodbye to. Herbal colours only, please.', 'रंग, ठंडाई और ढेर सारी मस्ती!\nहोली हमारे साथ: [तारीख़], [समय] से [समय] तक\n[छत / बग़ीचा, पता]\nपुराने सफ़ेद कपड़े पहनकर आइए। सिर्फ़ हर्बल रंग।') },
    ],
    tips: [
      n('Say what kind of colour you will use and whether there will be water; guests with sensitive skin or small children need to know.', 'लिखिए कि रंग कैसे होंगे और पानी होगा या नहीं; छोटे बच्चों वाले और नाज़ुक त्वचा वाले मेहमानों को यह जानना ज़रूरी है।'),
      n('Give an end time and mention where people can wash up and have lunch.', 'ख़त्म होने का समय लिखिए, और यह भी कि हाथ-मुँह धोने और भोजन का इंतज़ाम कहाँ है।'),
    ],
  },

  christmas: {
    aboutTitle: n('Christmas card messages that don’t sound copied', 'क्रिसमस कार्ड में क्या लिखें'),
    about: [
      n(
        'A Christmas card can be religious, with a line about the birth of Jesus, or simply seasonal. Choose by who will read it: “Merry Christmas” suits friends who celebrate, while “Season’s Greetings” is safe for a mixed office list.',
        'क्रिसमस कार्ड धार्मिक भी हो सकता है, जिसमें यीशु के जन्म की बात हो, और साधारण शुभकामना वाला भी। पढ़ने वाले के हिसाब से चुनिए: क्रिसमस मनाने वाले मित्रों के लिए “मेरी क्रिसमस”, और दफ़्तर की मिली-जुली सूची के लिए “सीज़न्स ग्रीटिंग्स”।',
      ),
      n(
        'In India, many families welcome neighbours of every faith on Christmas Day with plum cake, kulkuls or rose cookies. If that is your plan, send a party invitation with an open-house window, so people can drop in after their own lunch.',
        'भारत में कई ईसाई परिवार क्रिसमस के दिन हर धर्म के पड़ोसियों का प्लम केक और कुलकुल से स्वागत करते हैं। ऐसा सोच रहे हैं तो पार्टी का निमंत्रण भेजिए और आने का समय खुला रखिए, ताकि लोग अपनी सुविधा से आ सकें।',
      ),
    ],
    wording: [
      { label: n('Faith-filled', 'आस्था के साथ'), text: n('Unto us a child is born.\nMay the peace of Christmas stay in your home\nthrough the coming year.\n\nMerry Christmas, [Family name]', 'प्रभु यीशु के जन्म का यह पर्व\nआपके घर में शांति और प्रेम लाए।\nक्रिसमस की हार्दिक शुभकामनाएँ!\n\n[परिवार का नाम]') },
      { label: n('Open house', 'घर पर बुलावा'), text: n('Cake, carols and an open door.\nDrop in on Christmas Day, any time from [time] to [time].\n[Address]\nBring the children; Santa has promised to come.', 'केक, कैरल और खुला दरवाज़ा।\nक्रिसमस के दिन [समय] से [समय] के बीच कभी भी आइए।\n[पता]\nबच्चों को ज़रूर लाइए, सांता आने वाले हैं।') },
    ],
    tips: [
      n('Friends overseas often send cards from early December, so sending by the middle of the month feels right to them.', 'विदेश में रहने वाले मित्र दिसंबर की शुरुआत से कार्ड भेजने लगते हैं; उन्हें महीने के बीच तक भेज दीजिए।'),
      n('Add one line of family news. It is the part people read twice.', 'परिवार की एक छोटी ख़बर जोड़ दीजिए। लोग वही पंक्ति दोबारा पढ़ते हैं।'),
    ],
  },

  'new-year': {
    aboutTitle: n('New Year greetings and party invitations', 'नए साल की शुभकामनाएँ और पार्टी का निमंत्रण'),
    about: [
      n(
        'A New Year greeting looks both ways: a thank-you for the year ending, and a wish for the one beginning. It is also the one card you can send to everyone, whatever their faith, which makes it popular with businesses.',
        'नए साल का कार्ड दोनों ओर देखता है: बीते साल का धन्यवाद, और आने वाले साल की कामना। यह ऐसा कार्ड है जो हर धर्म के व्यक्ति को भेजा जा सकता है, इसलिए कारोबारियों में भी लोकप्रिय है।',
      ),
      n(
        'For a party on the 31st, guests are choosing between several plans. Invite early, say what happens at midnight, and tell them how they will get home: roads and cabs are difficult in most cities that night.',
        '31 दिसंबर की पार्टी के लिए मेहमानों के पास कई विकल्प होते हैं। जल्दी बुलाइए, लिखिए कि आधी रात को क्या होगा, और घर लौटने की बात भी बताइए, क्योंकि उस रात ज़्यादातर शहरों में गाड़ी मिलना मुश्किल होता है।',
      ),
    ],
    wording: [
      { label: n('Greeting', 'शुभकामना'), text: n('Thank you for being part of our year.\nMay the next one be kind to you.\nHappy New Year [year]!\n\n[Name / family]', 'बीता साल आपके साथ अच्छा रहा,\nआने वाला साल आपके लिए और अच्छा हो।\nनव वर्ष [वर्ष] की हार्दिक शुभकामनाएँ!\n\n[नाम / परिवार]') },
      { label: n('New Year’s Eve party', '31 की रात की पार्टी'), text: n('Let’s end the year properly.\n31 December, from [time] until next year\n[Venue]\nDinner at [time], countdown on the terrace.\nTell us by [date] so we can save you a seat.', 'साल को साथ में विदा करते हैं!\n31 दिसंबर, [समय] से अगले साल तक\n[स्थान]\nभोजन [समय] बजे, काउंटडाउन छत पर।\n[तारीख़] तक बता दीजिए कि आप आ रहे हैं।') },
    ],
    tips: [
      n('Check the year on the card. The most common New Year mistake is sending last year’s number.', 'कार्ड पर साल ज़रूर जाँचिए। सबसे आम ग़लती पुराने साल का अंक छप जाना है।'),
      n('Many Indian communities have their own new year, such as Ugadi, Gudi Padwa, Puthandu, Vishu or Poila Boishakh. A second greeting on that day means a lot.', 'कई समुदायों का अपना नव वर्ष होता है: उगादी, गुड़ी पड़वा, पुथांडु, विशु या पोइला बोइशाख। उस दिन भेजी गई बधाई बहुत मायने रखती है।'),
    ],
  },

  'raksha-bandhan': {
    aboutTitle: n('Rakhi messages for brothers and sisters', 'भाई-बहन के लिए राखी संदेश'),
    about: [
      n(
        'On Raksha Bandhan, on the full moon of Shravan, a sister ties a rakhi on her brother’s wrist and he promises to stand by her. Many people now tie rakhis to sisters, cousins, bhabhis and close friends too.',
        'श्रावण की पूर्णिमा को रक्षाबंधन पर बहन भाई की कलाई पर राखी बाँधती है और भाई उसका साथ देने का वचन देता है। अब कई घरों में बहनों, भाभियों, चचेरे भाई-बहनों और क़रीबी दोस्तों को भी राखी बाँधी जाती है।',
      ),
      n(
        'When a brother and sister live in different cities, the rakhi goes by post and the card goes by phone. A card with a childhood photo says more than a forwarded verse, and it arrives on the day even if the envelope does not.',
        'जब भाई-बहन अलग शहरों में हों, तो राखी डाक से जाती है और कार्ड फ़ोन पर। बचपन की फ़ोटो वाला कार्ड किसी फ़ॉरवर्ड की हुई शायरी से ज़्यादा कहता है, और लिफ़ाफ़ा देर से पहुँचे तो भी कार्ड समय पर पहुँच जाता है।',
      ),
    ],
    wording: [
      { label: n('Sister to brother', 'बहन की ओर से'), text: n('You broke my toys and fought everyone else who tried to.\nHappy Raksha Bandhan, bhai.\nThe rakhi is in the post. My gift should be too.\n\n[Name]', 'बचपन में सबसे ज़्यादा तुझसे लड़ी,\nऔर सबसे ज़्यादा भरोसा भी तुझ पर ही है।\nरक्षाबंधन की ढेर सारी बधाई, भैया!\n\n[नाम]') },
      { label: n('Brother to sister', 'भाई की ओर से'), text: n('Wherever you are, I am one phone call away.\nHappy Raksha Bandhan, [name].\n\nYour brother, [name]', 'तू जहाँ भी रहे, बस एक फ़ोन की दूरी पर हूँ।\nरक्षाबंधन की शुभकामनाएँ, [नाम]।\n\nतेरा भाई, [नाम]') },
    ],
    tips: [
      n('Many families tie the rakhi only in the muhurat and avoid the Bhadra period. If relatives are coming over, share the time your family will follow.', 'कई परिवार राखी मुहूर्त में ही बाँधते हैं और भद्रा काल से बचते हैं। रिश्तेदार आ रहे हों तो अपने घर का तय समय बता दीजिए।'),
      n('Post a physical rakhi at least ten days ahead, earlier if it is going abroad.', 'राखी डाक से भेजनी हो तो कम से कम दस दिन पहले भेजिए, विदेश के लिए और पहले।'),
    ],
  },

  'bhai-dooj': {
    aboutTitle: n('What is Bhai Dooj, and what to write', 'भाई दूज क्या है और कार्ड में क्या लिखें'),
    about: [
      n(
        'Bhai Dooj usually falls two days after Diwali. A sister puts a tilak on her brother’s forehead, does his aarti and feeds him, and he brings her a gift. It is Bhau Beej in Maharashtra and Bhai Phonta in Bengal.',
        'भाई दूज आमतौर पर दीपावली के दो दिन बाद आती है। बहन भाई के माथे पर तिलक लगाती है, आरती उतारती है और भोजन कराती है, और भाई उसे उपहार देता है। महाराष्ट्र में इसे भाऊबीज और बंगाल में भाई फोंटा कहते हैं।',
      ),
      n(
        'The old story is of Yamuna welcoming her brother Yama to her home, which is why the day is also called Yama Dwitiya. In many families it is the brother who travels to his married sister’s house, so an invitation from her is part of the custom.',
        'कथा है कि इस दिन यमुना ने अपने भाई यम का घर पर स्वागत किया था, इसलिए इसे यम द्वितीया भी कहते हैं। कई परिवारों में भाई अपनी विवाहित बहन के घर जाता है, इसलिए बहन का बुलावा इस रीत का हिस्सा है।',
      ),
    ],
    wording: [
      { label: n('Invitation from a sister', 'बहन का बुलावा'), text: n('Bhaiya, the tilak thali is ready and so is your favourite lunch.\nCome home on Bhai Dooj, [date], by [time].\nBring bhabhi and the children. Gifts are optional (they are not).', 'भैया, तिलक की थाली सजी है और आपकी पसंद का खाना भी।\nभाई दूज पर [तारीख़] को [समय] बजे तक घर आ जाइए।\nभाभी और बच्चों को भी साथ लाइए।') },
      { label: n('Greeting', 'बधाई'), text: n('A tilak from far away, and a prayer for your long life.\nHappy Bhai Dooj!\n\n[Name]', 'दूर से ही सही, तिलक और लंबी उम्र की दुआ भेज रही हूँ।\nभाई दूज की हार्दिक शुभकामनाएँ!\n\n[नाम]') },
    ],
    tips: [
      n('Use the name your family uses: Bhau Beej and Bhai Phonta cards read oddly with “Bhai Dooj” printed on them.', 'वही नाम लिखिए जो आपके घर में बोला जाता है: भाऊबीज, भाई फोंटा या भाई दूज।'),
      n('Invite him for a meal, not only for the tilak. The day is really about eating together.', 'सिर्फ़ तिलक के लिए नहीं, भोजन के लिए बुलाइए। यह दिन साथ बैठकर खाने का है।'),
    ],
  },

  eid: {
    aboutTitle: n('Eid Mubarak messages and dawat invitations', 'ईद मुबारक संदेश और दावत का न्योता'),
    about: [
      n(
        'Eid al-Fitr comes at the end of Ramadan, and Eid al-Adha about ten weeks later. “Eid Mubarak” is right for both. After the morning prayer, families visit each other, children receive Eidi, and sewaiyan or sheer khurma is served to everyone who comes.',
        'ईद-उल-फ़ित्र रमज़ान के बाद आती है और ईद-उल-अज़हा उसके क़रीब दस हफ़्ते बाद। “ईद मुबारक” दोनों पर कहा जाता है। सुबह की नमाज़ के बाद लोग एक-दूसरे के घर जाते हैं, बच्चों को ईदी मिलती है, और हर आने वाले को सेवइयाँ या शीर ख़ुरमा पेश किया जाता है।',
      ),
      n(
        'The day depends on the moon, so it is confirmed only the evening before. For an Eid dawat, write “on the second day of Eid” or “the Sunday after Eid”, and confirm the date once the moon is sighted. Guests are used to that.',
        'ईद का दिन चाँद पर निर्भर करता है, इसलिए एक शाम पहले ही तय होता है। दावत के लिए “ईद के दूसरे दिन” या “ईद के बाद वाले इतवार” लिखिए और चाँद दिखने पर तारीख़ पक्की कर दीजिए।',
      ),
    ],
    wording: [
      { label: n('Greeting', 'मुबारकबाद'), text: n('Eid Mubarak!\nMay Allah accept your prayers and fasts,\nand fill your home with barakah.\n\n[Name] and family', 'ईद मुबारक!\nअल्लाह आपकी इबादतें क़ुबूल करे\nऔर आपके घर को ख़ुशियों और बरकत से भर दे।\n\n[नाम] और अहल-ए-ख़ाना') },
      { label: n('Eid dawat', 'ईद की दावत'), text: n('Eid isn’t complete without you at our table.\nJoin us for lunch on the second day of Eid, inshaAllah, at [time].\n[Address]\nCome hungry. There is biryani.', 'आपके बिना ईद अधूरी है।\nइंशाअल्लाह ईद के दूसरे दिन दोपहर [समय] बजे\nहमारे यहाँ दावत में तशरीफ़ लाइए।\n[पता]') },
    ],
    tips: [
      n('Send greetings after the moon is announced, not before: an early “Eid Mubarak” can be a day off.', 'मुबारकबाद चाँद के एलान के बाद भेजिए, वरना एक दिन का फ़र्क़ पड़ सकता है।'),
      n('When inviting friends of other faiths, mention vegetarian dishes if you are making them. Many will hesitate to ask.', 'दूसरे धर्मों के दोस्तों को बुला रहे हों और शाकाहारी खाना भी बन रहा हो, तो लिख दीजिए। कई लोग पूछने में झिझकते हैं।'),
    ],
  },

  navratri: {
    aboutTitle: n('Navratri wishes and garba night invitations', 'नवरात्रि की शुभकामनाएँ और गरबा का निमंत्रण'),
    about: [
      n(
        'Navratri is nine nights in honour of the nine forms of Maa Durga. Some families fast, some keep an akhand jyot, and on Ashtami or Navami many invite young girls for kanya pujan. In Gujarat and far beyond it, the nights belong to garba and dandiya.',
        'नवरात्रि माँ दुर्गा के नौ रूपों की आराधना की नौ रातें हैं। कोई व्रत रखता है, कोई अखंड ज्योत जलाता है, और अष्टमी या नवमी पर कई घरों में कन्या पूजन होता है। गुजरात में, और अब हर जगह, इन रातों में गरबा और डांडिया होता है।',
      ),
      n(
        'These are three different invitations. Kanya pujan is a morning at home and is sent to parents. Mata ki chowki is an evening of bhajans. A garba night needs an entry time, a dress code and a word on whether dandiya sticks are provided.',
        'इसलिए निमंत्रण भी तीन तरह के होते हैं। कन्या पूजन सुबह घर पर होता है और बुलावा माता-पिता को जाता है। माता की चौकी भजनों की शाम है। गरबा नाइट में प्रवेश का समय, ड्रेस कोड और डांडिया मिलेगी या लानी है, यह लिखना ज़रूरी है।',
      ),
    ],
    wording: [
      { label: n('Garba night', 'गरबा नाइट'), text: n('Nine nights, and one of them is ours!\nGarba and dandiya, [date], from [time]\n[Venue]\nAarti at [time]. Chaniya choli and kediyu encouraged, comfortable shoes essential.', 'नौ रातों में से एक रात हमारे साथ!\nगरबा और डांडिया, [तारीख़], [समय] से\n[स्थान]\nआरती [समय] बजे। चनिया-चोली और केडियू में आइए।') },
      { label: n('Kanya pujan', 'कन्या पूजन'), text: n('On Ashtami, [date], we are holding kanya pujan at home at [time].\nPlease bless us by sending [daughter’s name].\nPrasad of halwa, puri and chana will be served.\n\n[Family name], [address]', 'अष्टमी, [तारीख़] को प्रातः [समय] बजे हमारे घर कन्या पूजन है।\nकृपया बिटिया [नाम] को अवश्य भेजें।\nहलवा, पूड़ी और चने का प्रसाद रहेगा।\n\n[परिवार], [पता]') },
    ],
    tips: [
      n('Say whether the food is vrat-friendly, without grain and onion or garlic, so fasting guests can plan.', 'लिखिए कि भोजन व्रत वाला है या नहीं, ताकि व्रत रखने वाले मेहमान तैयारी से आएँ।'),
      n('Each night has its own colour in many cities. Name the colour if you are following it.', 'कई शहरों में हर रात का एक रंग तय होता है। आप मान रहे हों तो रंग ज़रूर लिखिए।'),
    ],
  },

  'ganesh-chaturthi': {
    aboutTitle: n('Inviting people home for Ganpati darshan', 'गणपति दर्शन के लिए निमंत्रण'),
    about: [
      n(
        'Families who bring Ganpati home keep the murti for one and a half, three, five, seven or ten days. Friends and neighbours come for darshan through those days, usually in the evening for aarti and modak, so one invitation has to cover several days.',
        'जो परिवार घर में गणपति बैठाते हैं, वे मूर्ति को डेढ़, तीन, पाँच, सात या दस दिन रखते हैं। इन दिनों मित्र और पड़ोसी दर्शन के लिए आते हैं, अक्सर शाम को आरती और मोदक के समय, इसलिए एक ही निमंत्रण में कई दिनों की बात लिखनी होती है।',
      ),
      n(
        'Write four things: the day of sthapana, the daily aarti times, the day of visarjan, and when guests are welcome. In Maharashtra and Goa many families also invite close relatives for the Gauri puja that falls within these days.',
        'चार बातें लिखिए: स्थापना का दिन, रोज़ की आरती का समय, विसर्जन का दिन, और दर्शन का समय। महाराष्ट्र और गोवा में कई परिवार इन्हीं दिनों में आने वाली गौरी पूजा के लिए भी क़रीबी रिश्तेदारों को बुलाते हैं।',
      ),
    ],
    wording: [
      { label: n('Darshan at home', 'घर पर दर्शन'), text: n('Ganpati Bappa Morya!\nBappa is coming home on [date].\nPlease join us for darshan and prasad.\n\nAarti: [time] and [time], every day\nVisarjan: [date], [time]\n[Family name], [address]', 'गणपति बप्पा मोरया!\n[तारीख़] को बप्पा हमारे घर पधार रहे हैं।\nदर्शन और प्रसाद के लिए आप सपरिवार आमंत्रित हैं।\n\nआरती: प्रतिदिन [समय] और [समय]\nविसर्जन: [तारीख़], [समय]\n[परिवार], [पता]') },
      { label: n('Greeting', 'शुभकामना'), text: n('May Vighnaharta clear every path you walk this year.\nHappy Ganesh Chaturthi!\n\n[Name]', 'विघ्नहर्ता आपके हर मार्ग की बाधा दूर करें।\nगणेश चतुर्थी की हार्दिक शुभकामनाएँ!\n\n[नाम]') },
    ],
    tips: [
      n('Give a darshan window, such as 5 to 9 pm, instead of one time, so your home doesn’t fill up all at once.', 'एक समय की जगह दर्शन की अवधि लिखिए, जैसे शाम 5 से 9, ताकि सब एक साथ न पहुँचें।'),
      n('If your murti is eco-friendly or the visarjan is at home, say so. Guests like to know.', 'मूर्ति मिट्टी की है या विसर्जन घर पर ही होगा, तो लिखिए। मेहमानों को यह जानना अच्छा लगता है।'),
    ],
  },

  lohri: {
    aboutTitle: n('What makes a first Lohri special', 'पहली लोहड़ी क्यों ख़ास होती है'),
    about: [
      n(
        'Lohri is the Punjabi bonfire festival of mid-January, held on the night before Makar Sankranti. People walk around the fire, offer til, rewri, popcorn and peanuts, and sing about Dulla Bhatti, the folk hero of Punjab.',
        'लोहड़ी जनवरी के मध्य में, मकर संक्रांति से एक रात पहले मनाया जाने वाला पंजाबी पर्व है। लोग आग के चारों ओर घूमते हैं, तिल, रेवड़ी, मक्का और मूँगफली अर्पित करते हैं, और दुल्ला भट्टी के गीत गाते हैं।',
      ),
      n(
        'The first Lohri after a wedding or a birth is celebrated on a bigger scale, often with a hall, a dhol and dinner. That invitation should name the new bride and groom or the baby: they are the reason everyone is coming.',
        'शादी या बच्चे के जन्म के बाद की पहली लोहड़ी बड़े स्तर पर मनाई जाती है, अक्सर हॉल, ढोल और भोजन के साथ। ऐसे निमंत्रण में नए जोड़े या बच्चे का नाम सबसे ऊपर होना चाहिए, क्योंकि सब उन्हीं के लिए आ रहे हैं।',
      ),
    ],
    wording: [
      { label: n('Baby’s first Lohri', 'बच्चे की पहली लोहड़ी'), text: n('Our little [name] is celebrating a first Lohri,\nand the fire won’t be warm enough without you.\n\n[Date], bonfire at [time], dinner after\n[Address]\nDhol, gidda and plenty of gajak.\n[Grandparents] · [Parents]', 'हमारे नन्हे [नाम] की पहली लोहड़ी है,\nऔर आपके बिना रौनक अधूरी रहेगी।\n\n[तारीख़], लोहड़ी [समय] बजे, फिर भोजन\n[पता]\nढोल, गिद्दा और ढेर सारी गजक।\n[दादा-दादी] · [माता-पिता]') },
      { label: n('Greeting', 'बधाई'), text: n('Lohri di lakh lakh vadhaiyan!\nMay your year be as sweet as rewri and as warm as the fire.\n\n[Family name]', 'लोहड़ी दी लख लख वधाइयाँ!\nरेवड़ी की मिठास और आग की गरमाहट साल भर आपके साथ रहे।\n\n[परिवार का नाम]') },
    ],
    tips: [
      n('Say if the bonfire is outdoors. Mid-January nights in the north are cold, and elders will want a shawl and a chair.', 'आग खुले में जलेगी तो लिखिए। उत्तर भारत में जनवरी की रात ठंडी होती है; बड़ों को शॉल और कुर्सी चाहिए होगी।'),
      n('If it is a double celebration, for a wedding and a baby in the same family, one card with both names is warmer than two.', 'घर में शादी और बच्चे, दोनों की पहली लोहड़ी हो, तो दो की जगह दोनों नामों वाला एक कार्ड ज़्यादा अच्छा लगता है।'),
    ],
  },

  sankranti: {
    aboutTitle: n('One harvest festival, many names', 'एक फ़सल पर्व, कई नाम'),
    about: [
      n(
        'In mid-January the sun enters Makar, and India celebrates the harvest under different names: Makar Sankranti, Pongal in Tamil Nadu, Uttarayan in Gujarat, Magh Bihu in Assam and Khichdi in eastern Uttar Pradesh and Bihar.',
        'जनवरी के मध्य में सूर्य मकर राशि में प्रवेश करता है और पूरे भारत में फ़सल का पर्व अलग-अलग नामों से मनाया जाता है: मकर संक्रांति, तमिलनाडु में पोंगल, गुजरात में उत्तरायण, असम में माघ बिहू, और पूर्वी उत्तर प्रदेश व बिहार में खिचड़ी।',
      ),
      n(
        'The invitations differ too. Uttarayan means a terrace, kites and undhiyu. In Maharashtra married women invite each other for haldi-kunku and give small gifts. Pongal is a family morning around the pot of rice as it boils over.',
        'निमंत्रण भी अलग होते हैं। उत्तरायण यानी छत, पतंग और उँधियू। महाराष्ट्र में सुहागिनें एक-दूसरे को हल्दी-कुंकू के लिए बुलाती हैं और छोटे उपहार (वाण) देती हैं। पोंगल उफ़नते चावल की हाँडी के आसपास परिवार की सुबह है।',
      ),
    ],
    wording: [
      { label: n('Kite party', 'पतंग पार्टी'), text: n('Kai po che!\nThe terrace is booked and the manjha is ready.\n[Date], from [time] until the last kite falls\n[Address]\nUndhiyu, jalebi and chikki on the house.', 'काई पो छे!\nछत तैयार है, मांझा तैयार है, बस आप चाहिए।\n[तारीख़], [समय] से आख़िरी पतंग कटने तक\n[पता]\nतिल के लड्डू और गरम जलेबी साथ में।') },
      { label: n('Haldi-kunku', 'हल्दी-कुंकू'), text: n('Tilgul ghya, god god bola!\nPlease join us for haldi-kunku\n[Date], [time] to [time]\n[Name], [address]', 'तिळगुळ घ्या, गोड गोड बोला!\nहल्दी-कुंकू के लिए आप सादर आमंत्रित हैं\n[तारीख़], [समय] से [समय] तक\n[नाम], [पता]') },
    ],
    tips: [
      n('Use the name your guests use. A Tamil family will expect Pongal, and a Gujarati family Uttarayan.', 'वही नाम लिखिए जो मेहमान बोलते हैं: तमिल परिवार के लिए पोंगल, गुजराती परिवार के लिए उत्तरायण।'),
      n('Ask for cotton thread only at a kite party. Glass-coated and nylon manjha injures birds and people, and is banned in many places.', 'पतंग पार्टी में सिर्फ़ सूती धागा लाने को कहिए। काँच वाला और नायलॉन मांझा पक्षियों और लोगों को घायल करता है और कई जगह प्रतिबंधित है।'),
    ],
  },

  onam: {
    aboutTitle: n('Onam wishes and sadhya invitations', 'ओणम की शुभकामनाएँ और सद्या का निमंत्रण'),
    about: [
      n(
        'Onam is Kerala’s harvest festival, celebrated in the month of Chingam to welcome King Mahabali home. Families lay a pookalam of fresh flowers at the door for ten days, adding to it each morning until Thiruvonam, the main day.',
        'ओणम केरल का फ़सल पर्व है, जो चिंगम महीने में राजा महाबली के स्वागत में मनाया जाता है। परिवार दस दिन तक दरवाज़े पर ताज़े फूलों की पूकलम बनाते हैं और मुख्य दिन तिरुवोणम तक उसे रोज़ बढ़ाते हैं।',
      ),
      n(
        'The heart of it is the Onam sadhya, a vegetarian meal of many dishes served on a banana leaf. Malayali associations across India and abroad hold a shared sadhya on a weekend near the festival, so their invitations need the batch or seating time.',
        'इसका केंद्र है ओणम सद्या, केले के पत्ते पर परोसा जाने वाला कई व्यंजनों का शाकाहारी भोजन। भारत और विदेश में मलयाली संगठन त्योहार के आसपास किसी सप्ताहांत पर सामूहिक सद्या रखते हैं, इसलिए उनके निमंत्रण में पंगत का समय लिखना ज़रूरी है।',
      ),
    ],
    wording: [
      { label: n('Sadhya at home', 'घर पर सद्या'), text: n('Happy Onam!\nThe pookalam is at the door and the leaf is laid.\nJoin us for Onam sadhya\n[Date], [time]\n[Family name], [address]\nMundu and kasavu sarees very welcome.', 'ओणम की शुभकामनाएँ!\nदरवाज़े पर पूकलम सजी है और पत्तल बिछी है।\nओणम सद्या के लिए हमारे घर आइए\n[तारीख़], [समय]\n[परिवार], [पता]') },
      { label: n('Greeting', 'शुभकामना'), text: n('Onashamsakal!\nMay Maveli find your home full of laughter this year.\n\n[Name] and family', 'ओणाशंसकल!\nइस वर्ष महाबली आपके घर को हँसी-ख़ुशी से भरा पाएँ।\n\n[नाम] और परिवार') },
    ],
    tips: [
      n('Write the greeting in Malayalam for elders: ഓണാശംസകൾ (Onashamsakal).', 'बड़ों के लिए शुभकामना मलयालम में लिखिए: ഓണാശംസകൾ (ओणाशंसकल)।'),
      n('Sadhya is served in order and eaten together, so ask guests to come fifteen minutes before the serving time.', 'सद्या क्रम से परोसी जाती है और सब साथ खाते हैं, इसलिए मेहमानों को पंद्रह मिनट पहले बुलाइए।'),
    ],
  },

  'durga-puja': {
    aboutTitle: n('Durga Puja, day by day', 'दुर्गा पूजा, दिन के हिसाब से'),
    about: [
      n(
        'The main days run from Shashthi, when the face of the goddess is unveiled, through Saptami, Ashtami and Navami to Dashami, when she is bid farewell. Guests usually plan around two moments: the Ashtami anjali in the morning and the dhunuchi dance after evening aarti.',
        'मुख्य दिन षष्ठी से शुरू होते हैं, जब माँ के मुख का दर्शन होता है, फिर सप्तमी, अष्टमी, नवमी और दशमी, जब माँ को विदा किया जाता है। मेहमान अक्सर दो पल चुनते हैं: अष्टमी की सुबह की अंजलि और शाम की आरती के बाद धुनुची नृत्य।',
      ),
      n(
        'An invitation to a family puja or a neighbourhood pandal should list the times for each day: anjali, bhog, sandhya aarti and, on Dashami, sindoor khela. After immersion the greeting changes to “Shubho Bijoya”, said with sweets and respect to elders.',
        'घर की पूजा या मोहल्ले के पंडाल के निमंत्रण में हर दिन का समय लिखिए: अंजलि, भोग, संध्या आरती और दशमी को सिंदूर खेला। विसर्जन के बाद अभिवादन बदलकर “शुभो बिजोया” हो जाता है, जिसमें मिठाई दी जाती है और बड़ों को प्रणाम किया जाता है।',
      ),
    ],
    wording: [
      { label: n('Family puja', 'घर की पूजा'), text: n('Maa is coming home.\nThe [Surname] family invites you to our Durga Puja\n\nAshtami anjali: [date], [time]\nBhog: [time] · Sandhya aarti: [time]\nSindoor khela: Dashami, [time]\n[Address]', 'माँ आ रही हैं।\n[उपनाम] परिवार की दुर्गा पूजा में आप सादर आमंत्रित हैं\n\nअष्टमी अंजलि: [तारीख़], [समय]\nभोग: [समय] · संध्या आरती: [समय]\nसिंदूर खेला: दशमी, [समय]\n[पता]') },
      { label: n('After Dashami', 'दशमी के बाद'), text: n('Shubho Bijoya!\nPronam to the elders, love to the little ones,\nand sweets waiting for you at our place.\n\n[Name]', 'शुभो बिजोया!\nबड़ों को प्रणाम, छोटों को प्यार,\nऔर आपके लिए मिठाई तैयार है।\n\n[नाम]') },
    ],
    tips: [
      n('Anjali is taken fasting in many families. Give the exact time, and say when bhog begins.', 'कई परिवारों में अंजलि ख़ाली पेट दी जाती है। सही समय लिखिए और यह भी कि भोग कब शुरू होगा।'),
      n('Tithis can begin or end mid-day, so confirm the timings with your purohit before the card goes out.', 'तिथि दिन के बीच में बदल सकती है, इसलिए कार्ड भेजने से पहले पुरोहित से समय पक्का कर लीजिए।'),
    ],
  },

  'karva-chauth': {
    aboutTitle: n('What happens on Karva Chauth', 'करवा चौथ पर क्या होता है'),
    about: [
      n(
        'On the fourth day after the Kartik full moon, many married women in north and west India fast from sunrise until they see the moon, for their husbands’ long life. The day begins before dawn with sargi, sent or given by the mother-in-law. Some husbands now keep the fast too.',
        'कार्तिक मास में पूर्णिमा के बाद चौथे दिन उत्तर और पश्चिम भारत की कई सुहागिनें सूर्योदय से चाँद दिखने तक पति की लंबी उम्र के लिए व्रत रखती हैं। दिन की शुरुआत भोर से पहले सास की दी हुई सरगी से होती है। अब कई पति भी साथ में व्रत रखते हैं।',
      ),
      n(
        'In the late afternoon, women gather in their wedding finery to hear the katha and pass their thalis around the circle. This group puja is what most Karva Chauth invitations are for, and it ends well before moonrise so that everyone can be home.',
        'शाम से पहले महिलाएँ सज-धजकर इकट्ठी होती हैं, कथा सुनती हैं और गोले में बैठकर थालियाँ घुमाती हैं। करवा चौथ के ज़्यादातर निमंत्रण इसी सामूहिक पूजा के होते हैं, जो चाँद निकलने से काफ़ी पहले ख़त्म हो जाती है ताकि सब घर पहुँच सकें।',
      ),
    ],
    wording: [
      { label: n('Group puja', 'सामूहिक पूजा'), text: n('Let’s fast together, so that the hours pass faster!\nKarva Chauth katha and puja\n[Date], [time] sharp\n[Name], [address]\nPlease bring your thali and karva. Mehndi from [time].', 'साथ बैठेंगे तो व्रत भी आसान लगेगा!\nकरवा चौथ की कथा और पूजा\n[तारीख़], ठीक [समय] बजे\n[नाम], [पता]\nअपनी थाली और करवा साथ लाइए। मेहंदी [समय] से।') },
      { label: n('Husband to wife', 'पति की ओर से'), text: n('You fast for my long life.\nI only ask to spend it with you.\nHappy Karva Chauth, [name].', 'तुम मेरी लंबी उम्र माँगती हो,\nमैं बस वह उम्र तुम्हारे साथ माँगता हूँ।\nकरवा चौथ की शुभकामनाएँ, [नाम]।') },
    ],
    tips: [
      n('Start on time: everyone is fasting without water, and the katha must finish before dusk.', 'समय पर शुरू कीजिए: सब निर्जला व्रत में हैं, और कथा शाम ढलने से पहले पूरी होनी चाहिए।'),
      n('Moonrise differs from city to city. Share the local time, not one seen on TV.', 'चाँद निकलने का समय हर शहर में अलग होता है। अपने शहर का समय बताइए।'),
    ],
  },

  janmashtami: {
    aboutTitle: n('Janmashtami at home: what to put on the invitation', 'घर पर जन्माष्टमी: निमंत्रण में क्या लिखें'),
    about: [
      n(
        'Krishna was born at midnight, so Janmashtami is a late evening: bhajans, a decorated jhula with Bal Gopal, abhishek at twelve, then panjiri and makhan-mishri as prasad. Many guests will be fasting until that moment.',
        'कृष्ण का जन्म आधी रात को हुआ था, इसलिए जन्माष्टमी का कार्यक्रम देर शाम का होता है: भजन, बाल गोपाल का सजा हुआ झूला, बारह बजे अभिषेक, और फिर पंजीरी और माखन-मिश्री का प्रसाद। कई मेहमान उस समय तक व्रत में होते हैं।',
      ),
      n(
        'The next day is Nandotsav, and in Maharashtra, Dahi Handi, when teams of Govindas build human towers to break the pot. Schools and housing societies often add a Radha-Krishna fancy dress for children, which deserves its own line on the card.',
        'अगले दिन नंदोत्सव होता है, और महाराष्ट्र में दही हांडी, जब गोविंदाओं की टोलियाँ मटकी फोड़ती हैं। स्कूल और सोसाइटी अक्सर बच्चों की राधा-कृष्ण वेशभूषा भी रखते हैं, जिसे कार्ड पर अलग से लिखना चाहिए।',
      ),
    ],
    wording: [
      { label: n('Midnight celebration', 'जन्मोत्सव'), text: n('Nand ke anand bhayo!\nJoin us to welcome Kanha\n[Date]: bhajans from [time], janm and abhishek at midnight\n[Family name], [address]\nLittle Krishnas and Radhas, please come in costume.', 'नंद के आनंद भयो, जय कन्हैया लाल की!\nश्री कृष्ण जन्मोत्सव में आप सपरिवार आमंत्रित हैं\n[तारीख़]: भजन [समय] से, जन्म और अभिषेक रात 12 बजे\n[परिवार], [पता]\nबच्चों को राधा-कृष्ण के वेश में लाइए।') },
      { label: n('Greeting', 'शुभकामना'), text: n('May the flute be heard in your home today.\nHappy Janmashtami!\n\n[Name]', 'मुरली की मधुर तान आपके घर में सदा गूँजती रहे।\nजन्माष्टमी की हार्दिक शुभकामनाएँ!\n\n[नाम]') },
    ],
    tips: [
      n('Smarta and Vaishnava families may celebrate on different days. Write the date, not just “Janmashtami”.', 'स्मार्त और वैष्णव परिवार अलग-अलग दिन मना सकते हैं, इसलिए सिर्फ़ “जन्माष्टमी” नहीं, तारीख़ भी लिखिए।'),
      n('Families with small children may leave before midnight. Keep an early aarti and say so.', 'छोटे बच्चों वाले परिवार आधी रात से पहले लौट सकते हैं। एक आरती जल्दी रखिए और कार्ड पर लिखिए।'),
    ],
  },

  gurpurab: {
    aboutTitle: n('Inviting the sangat for a Gurpurab or a path', 'गुरपुरब और पाठ के लिए संगत को निमंत्रण'),
    about: [
      n(
        'A Gurpurab marks the life of one of the Sikh Gurus. The most widely celebrated is the Prakash Purab of Guru Nanak Dev Ji, on the full moon of Kartik. Gurdwaras hold prabhat pheris, an Akhand Path, kirtan and langar open to all.',
        'गुरपुरब सिख गुरु साहिबान के जीवन से जुड़े पावन दिन हैं। सबसे व्यापक रूप से श्री गुरु नानक देव जी का प्रकाश पर्व कार्तिक पूर्णिमा को मनाया जाता है। गुरुद्वारों में प्रभात फेरी, अखंड पाठ, कीर्तन और सबके लिए लंगर होता है।',
      ),
      n(
        'Families also invite the sangat for a path at home: an Akhand Path read without a break over about two days, a Sehaj Path read at its own pace, or a Sukhmani Sahib. The invitation gives the start and, above all, the time of bhog, when most people come.',
        'परिवार घर पर भी पाठ के लिए संगत को बुलाते हैं: लगभग दो दिन बिना रुके चलने वाला अखंड पाठ, धीरे-धीरे पढ़ा जाने वाला सहज पाठ, या सुखमनी साहिब। निमंत्रण में आरंभ का और सबसे ज़रूरी भोग का समय लिखा जाता है, क्योंकि ज़्यादातर लोग तभी आते हैं।',
      ),
    ],
    wording: [
      { label: n('Path at home', 'घर पर पाठ'), text: n('Ik Onkar Satgur Prasad\n\nWith Waheguru’s grace we are holding\nSri Akhand Path Sahib at our home.\nArambh: [date], [time]\nBhog: [date], [time], followed by kirtan and Guru ka langar\n[Family name], [address]', 'इक ओंकार सतगुर प्रसाद\n\nवाहेगुरु जी की कृपा से हमारे गृह पर\nश्री अखंड पाठ साहिब रखवाए जा रहे हैं।\nआरंभ: [तारीख़], [समय]\nभोग: [तारीख़], [समय], उपरांत कीर्तन और गुरु का लंगर\n[परिवार], [पता]') },
      { label: n('Greeting', 'बधाई'), text: n('Guru Nanak Dev Ji de Prakash Purab di lakh lakh vadhai.\nMay his light guide your home.\n\n[Family name]', 'श्री गुरु नानक देव जी के प्रकाश पर्व की लख लख बधाई।\nउनका प्रकाश आपके घर का मार्गदर्शन करे।\n\n[परिवार का नाम]') },
    ],
    tips: [
      n('Remind guests who are new to it to cover their heads and remove their shoes, and keep a few scarves by the door.', 'जो पहली बार आ रहे हों, उन्हें सिर ढकने और जूते उतारने की बात बता दीजिए, और दरवाज़े पर कुछ रुमाल रखिए।'),
      n('Leave portraits of the Gurus off anything that may be printed and thrown away. Ik Onkar or a Khanda is a common choice, and some families prefer only text.', 'जो काग़ज़ बाद में फेंका जा सकता है, उस पर गुरु साहिबान के चित्र न रखें। इक ओंकार या खंडा आम है, और कुछ परिवार सिर्फ़ शब्द पसंद करते हैं।'),
    ],
  },

  'group-trip': {
    aboutTitle: n('Getting a group trip out of the chat and onto the calendar', 'दोस्तों की ट्रिप को बातों से आगे ले जाएँ'),
    about: [
      n(
        'Most group trips fail in the chat: thirty messages about Goa and no date. An invitation with fixed dates, a rough cost and a deadline turns “let’s go” into a yes or a no. Decide the three things first, then invite.',
        'ज़्यादातर ट्रिप चैट में ही दम तोड़ देती हैं: गोवा पर तीस संदेश और कोई तारीख़ नहीं। तय तारीख़, अंदाज़न ख़र्च और जवाब की आख़िरी तारीख़ वाला निमंत्रण “चलते हैं यार” को हाँ या ना में बदल देता है।',
      ),
      n(
        'People say no to unknown costs more often than to high ones. Write what the per-person amount covers (stay, transport, food) and what it doesn’t, and how many places there are.',
        'लोग ज़्यादा ख़र्च से कम, अनजान ख़र्च से ज़्यादा घबराते हैं। लिखिए कि प्रति व्यक्ति राशि में क्या शामिल है (ठहरना, गाड़ी, खाना), क्या नहीं, और कुल कितनी जगह है।',
      ),
    ],
    wording: [
      { label: n('Trip invite', 'ट्रिप का निमंत्रण'), text: n('It’s finally happening.\n[Destination], [start date] to [end date]\n\nAbout ₹[amount] each: stay and transport included, food extra\n[Number] seats, first yes first served\nConfirm by [date], or we talk about you the whole trip.', 'आख़िरकार प्लान बन गया!\n[जगह], [तारीख़] से [तारीख़] तक\n\nलगभग ₹[राशि] प्रति व्यक्ति: ठहरना और गाड़ी शामिल, खाना अलग\nसिर्फ़ [संख्या] सीटें\n[तारीख़] तक पक्का कर दो, वरना पूरी ट्रिप तुम्हारी ही बातें होंगी।') },
      { label: n('Last call', 'आख़िरी याद'), text: n('Booking [destination] tonight at [time].\nIn or out? Silence counts as out.', 'आज रात [समय] बजे [जगह] की बुकिंग कर रहे हैं।\nचल रहे हो या नहीं? चुप रहे तो ना समझेंगे।') },
    ],
    tips: [
      n('Put the day-wise plan and packing list on the website link, so nobody has to scroll up for them.', 'दिन के हिसाब से प्लान और सामान की सूची वेबसाइट के लिंक पर रखिए, ताकि चैट में ढूँढना न पड़े।'),
      n('Collect a small advance with the yes. It is the only reliable headcount.', 'हाँ के साथ थोड़ा अग्रिम ले लीजिए। पक्की गिनती का यही भरोसेमंद तरीक़ा है।'),
    ],
  },

  'family-trip': {
    aboutTitle: n('Planning a family trip or yatra with three generations', 'तीन पीढ़ियों के साथ यात्रा की तैयारी'),
    about: [
      n(
        'A family trip has to work for a toddler and a grandmother on the same day. Relatives decide faster when the invitation shows how much walking there is, where the breaks are, and who is sharing which room or vehicle.',
        'परिवार की यात्रा ऐसी होनी चाहिए जो एक ही दिन में छोटे बच्चे और दादी, दोनों के लिए ठीक रहे। निमंत्रण में लिखा हो कि कितना पैदल चलना है, कहाँ रुकेंगे, और कौन किस कमरे या गाड़ी में है, तो रिश्तेदार जल्दी हाँ कहते हैं।',
      ),
      n(
        'For a yatra to a temple or tirth, add the darshan slot, the dress code, and the ID each person must carry. Registration is compulsory for some shrines, so collect names as they are written on the ID.',
        'तीर्थ या मंदिर की यात्रा हो तो दर्शन का समय, वस्त्रों का नियम और साथ रखने वाला पहचान पत्र भी लिखिए। कुछ धामों में पंजीकरण ज़रूरी है, इसलिए नाम वैसे ही लीजिए जैसे पहचान पत्र पर हैं।',
      ),
    ],
    wording: [
      { label: n('Family holiday', 'परिवार की छुट्टी'), text: n('All of us, one place, no excuses.\nThe [Surname] family trip to [destination]\n[Start date] to [end date]\n\nRooms are booked. Tell us by [date]: how many of you, and any food or medical needs.\nDadi has already packed.', 'सब साथ, एक जगह, कोई बहाना नहीं।\n[उपनाम] परिवार की [जगह] यात्रा\n[तारीख़] से [तारीख़] तक\n\nकमरे बुक हैं। [तारीख़] तक बताइए कि कितने लोग आएँगे और खाने या दवा की कोई ज़रूरत है क्या।\nदादी ने तो बैग बाँध भी लिया।') },
      { label: n('Yatra', 'तीर्थ यात्रा'), text: n('By [deity]’s grace we are going for darshan to [place]\nDeparture: [date], [time], from [place]\nReturn: [date]\nPlease carry an original ID and any regular medicines.\nContact: [name], [phone]', 'प्रभु की कृपा से [स्थान] दर्शन की यात्रा का कार्यक्रम बना है\nप्रस्थान: [तारीख़], [समय], [स्थान] से\nवापसी: [तारीख़]\nकृपया मूल पहचान पत्र और अपनी दवाइयाँ साथ रखें।\nसंपर्क: [नाम], [फ़ोन]') },
    ],
    tips: [
      n('Call the elders yourself. They will agree to a person, not to a link.', 'बड़ों को ख़ुद फ़ोन कीजिए। वे लिंक पर नहीं, आपके कहने पर हाँ करेंगे।'),
      n('Plan one fixed activity a day and leave the rest open. Mixed ages need slack.', 'एक दिन में एक ही तय कार्यक्रम रखिए, बाक़ी समय खुला छोड़िए।'),
    ],
  },

  'holiday-greeting': {
    aboutTitle: n('Season’s greetings and holiday cards', 'छुट्टियों की शुभकामना के कार्ड'),
    about: [
      n(
        '“Happy Holidays” and “Season’s Greetings” cover everything from Christmas to New Year in a single card. They suit a work list or friends in several countries, when you don’t know which festival each person keeps.',
        '“हैप्पी हॉलिडेज़” या “सीज़न्स ग्रीटिंग्स” एक ही कार्ड में क्रिसमस से नए साल तक सब समेट लेते हैं। दफ़्तर की सूची या कई देशों में रहने वाले मित्रों के लिए ये ठीक रहते हैं, जब पता न हो कि कौन कौन-सा पर्व मनाता है।',
      ),
      n(
        'A holiday card can also say where you have been: a family photo from the trip, one line about it, and a wish. It replaces the album nobody asked to scroll through.',
        'छुट्टियों का कार्ड यह भी बता सकता है कि आप कहाँ घूमकर आए: यात्रा की एक पारिवारिक फ़ोटो, उस पर एक पंक्ति, और एक शुभकामना। यह उस लंबे एल्बम से बेहतर है जिसे कोई पूरा नहीं देखता।',
      ),
    ],
    wording: [
      { label: n('To clients or colleagues', 'सहकर्मियों और ग्राहकों के लिए'), text: n('Thank you for a good year of working together.\nWishing you a restful break and a bright start to [year].\n\n[Name], [company]', 'साल भर साथ काम करने के लिए धन्यवाद।\nछुट्टियाँ आराम से बीतें और [वर्ष] की शुरुआत शानदार हो।\n\n[नाम], [कंपनी]') },
      { label: n('Family photo card', 'परिवार की फ़ोटो के साथ'), text: n('Greetings from [place], where [child’s name] met snow for the first time.\nHappy holidays from all [number] of us!\n\n[Names]', '[जगह] से नमस्ते, जहाँ [बच्चे का नाम] ने पहली बार बर्फ़ देखी।\nहम सब की ओर से छुट्टियों की शुभकामनाएँ!\n\n[नाम]') },
    ],
    tips: [
      n('Send work cards before people sign off for the year, not on the 24th.', 'दफ़्तर वाले कार्ड लोगों के छुट्टी पर जाने से पहले भेज दीजिए।'),
      n('If you are away, wait until you are home to post travel dates publicly.', 'घर से बाहर हों तो यात्रा की तारीख़ें लौटने के बाद ही सबके सामने डालिए।'),
    ],
  },
};
