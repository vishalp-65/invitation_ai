import { FREE_PLAN } from '@cardai/shared';
import type { MakerPage } from './content';
import { FREE_LINE } from './shared';

/**
 * More maker pages, added 2026-12-16 for phrasings no other page owned: the Hindi word "nyota",
 * "e-card", party invitations as people abroad search for them, and Indian weddings outside India.
 * Same rules as ./content.ts: one intent per page, and every claim must hold in the product.
 *
 * "Nyota" here is the Hindi word for an invitation. Never write that Noyta is "Nyota": other
 * businesses trade under that name.
 */
export const MORE_MAKER_PAGES: MakerPage[] = [
  {
    slug: 'nyota-card-maker',
    title: 'Nyota Card Maker: Shaadi Ka Nyota in Hindi (न्योता)',
    description:
      'Make a nyota (न्योता) online for a shaadi, byah, mundan, griha pravesh or puja: Hindi card, WhatsApp video and a link for replies. Free to make and share.',
    label: 'Nyota card maker',
    h1: 'Nyota card maker: shaadi ka nyota in Hindi, ready to send',
    intro:
      'A nyota (न्योता) is an invitation the way families say it at home: warm, personal, and in the name of the elders. Write the names, the date and the place once, and get a nyota card in Hindi or your own language, a short video for WhatsApp and a link where guests reply.',
    keywords: ['nyota card', 'shaadi ka nyota', 'shadi ka nyota', 'byah ka nyota', 'nyota card maker', 'न्योता कार्ड', 'शादी का न्योता', 'nimantran card', 'noyta'],
    designType: 'wedding',
    cta: { href: '/create', label: 'Make a nyota' },
    features: [
      ['Nyota in Hindi', 'Devanagari wording with the blessing line of your own tradition, in the name of your elders.'],
      ['Video nyota', 'A 9:16 video with music, kept under 16 MB so WhatsApp forwards it cleanly.'],
      ['A nyota for each family', 'Personal links open with that family’s name, like a card with their name on the envelope.'],
      ['Print a few', 'The same nyota as a 5×7 inch PDF, for the cards you carry to elders by hand.'],
    ],
    steps: [
      ['Choose the occasion', 'Shaadi, sagai, tilak, mundan, naamkaran, griha pravesh, katha, jagran, bhandara or a birthday.'],
      ['Write whose nyota it is', 'The names of the dada-dadi, parents and the family inviting, then whose ceremony it is.'],
      ['Add date and place', 'Every rasm or function with its own day, time and venue.'],
      ['Send it', 'Share the card or video on WhatsApp, and print a few for the elders.'],
    ],
    sections: [
      {
        id: 'what-is',
        h2: 'What is a nyota?',
        paras: [
          'Nyota (न्योता, also written न्यौता) is the everyday Hindi word for an invitation. It means the same as nimantran (निमंत्रण), but it is what people say rather than what the printer writes: “shaadi ka nyota aaya hai”, a wedding invitation has come.',
          'In many families the nyota is still given in person, with haldi-akshat or sweets, and the card is left behind as the record of the date and place. A WhatsApp nyota does not replace that visit. It reaches everyone you cannot visit, and reminds those you did.',
        ],
      },
      {
        id: 'what-to-write',
        h2: 'What to write in a shaadi ka nyota',
        paras: ['Keep the order families expect, and the nyota reads correctly to the oldest person in the house:'],
        list: [
          'The blessing line: श्री गणेशाय नमः, or the line of your own faith.',
          'The elders in whose name the family invites.',
          'The bride and groom, each with their parents’ names.',
          'Each function with its day, date, time and place.',
          'A closing line such as “सपरिवार पधारकर आशीर्वाद दें”.',
          'The names of the swagatakankshi or darshanabhilashi, and a phone number.',
        ],
      },
      {
        id: 'spellings',
        h2: 'Nyota, noyta, neota, byah: same invitation, many spellings',
        paras: [
          'The word is written many ways in English letters (nyota, neota, nyauta), and a wedding is shaadi, shadi, vivah, byah or biyah depending on where your family is from. The card follows your family, not the dictionary: every line of the wording can be edited, so write it the way it is said at home.',
          'Noyta, the name of this website, comes from the same word.',
        ],
      },
    ],
    faq: [
      ['Shaadi ka nyota online kaise banaye?', 'Noyta par shaadi chuniye, dono parivaar ke naam, tareekh aur jagah likhiye, phir design chuniye. Nyota card, video aur website link taiyar ho jaate hain. Card ko WhatsApp par bhejiye ya PDF chhapwaiye.'],
      ['Is a nyota the same as a nimantran?', 'Yes. Both mean an invitation. Nimantran is the formal word used on printed cards; nyota is the everyday word, and also the custom of inviting people in person.'],
      ['Can I make a nyota for mundan, griha pravesh or a katha?', 'Yes. Each occasion has its own wording and designs, and you can add any other occasion by name.'],
      ['Is the nyota card free?', `Making and sharing is free. ${FREE_LINE}`],
    ],
    occasions: ['wedding', 'tilak', 'mundan', 'griha-pravesh', 'satyanarayan-katha', 'naming-ceremony', 'jagran', 'bhandara'],
    guides: ['shaadi-ka-nyota-message', 'nyota-meaning', 'nimantran-patra-format', 'shaadi-ka-card-kaise-banaye'],
  },

  {
    slug: 'ecard-maker',
    title: 'E-Card Maker: Festival & Invitation Ecards Online',
    description:
      'Make an e-card online: Diwali, Holi, Eid, Christmas and New Year greeting ecards with your name, or invitation ecards for any event. Image or video, free.',
    label: 'E-card maker',
    h1: 'E-card maker: greeting cards and invitations to send online',
    intro:
      'An e-card is a card you send as an image, a video or a link instead of by post. Make a festival greeting with your family’s name on it, or an invitation e-card with the date, venue and RSVP, and send it on WhatsApp, by text or by email.',
    keywords: ['ecard maker', 'e card maker', 'online greeting card maker', 'ecard free', 'festival greeting card with name', 'e card invitation', 'video ecard'],
    designType: 'diwali',
    moreDesignTypes: ['christmas', 'holi', 'eid', 'new-year'],
    cta: { href: '/create', label: 'Make an e-card' },
    features: [
      ['Greeting e-cards', 'Sixteen Indian and international festivals, plus holiday greetings, with your name and message.'],
      ['Invitation e-cards', 'For weddings, birthdays, anniversaries and parties, with date, venue and a map.'],
      ['Image or video', 'An HD image, or a short vertical video with music from the same design.'],
      ['12 languages', 'Greetings and invitations in English, Hindi and 10 more Indian languages.'],
    ],
    steps: [
      ['Pick the festival or event', 'For a festival, choose a greeting to forward or an invitation to a party.'],
      ['Add your name and message', 'Use the suggested wish, or write your own.'],
      ['Choose a design', 'Preview any design with your own words, free.'],
      ['Download and send', 'Save the image or video and send it on WhatsApp, text or email.'],
    ],
    sections: [
      {
        id: 'greeting-or-invite',
        h2: 'Greeting e-card or invitation e-card?',
        paras: [
          'People use “e-card” for two different things. A greeting e-card carries a wish: Happy Diwali, Eid Mubarak, Merry Christmas. It has no date or venue, and people forward it. An invitation e-card asks someone to come, so it needs the date, time, place and a way to reply.',
          'Noyta makes both. Festivals let you choose either one; weddings, birthdays and family events are always invitations. It does not make “happy birthday to you” greeting cards: the birthday designs invite guests to the party.',
        ],
      },
      {
        id: 'good-ecard',
        h2: 'How to make an e-card people actually open',
        paras: ['Most e-cards are viewed on a phone, between other messages. A few habits help yours stand out from the forwards:'],
        list: [
          'Put your family’s name on it. A card with a name reads as a wish; one without reads as a forward.',
          'Keep the message to two or three lines.',
          'Send it the evening before or early on the day, before the flood of messages.',
          'Add one typed line above the card for close family.',
        ],
      },
    ],
    faq: [
      ['What is an e-card?', 'A card sent digitally, as an image, a video or a web link, instead of on paper. It can be a greeting, such as a Diwali wish, or an invitation to an event.'],
      ['Is an e-card the same as an e-invite?', 'An e-invite is one kind of e-card. Every e-invite asks people to an event; a greeting e-card only sends a wish.'],
      ['Can I make an e-card with my name for free?', `Yes. ${FREE_LINE}`],
      ['Can I send the e-card by email or text?', 'Yes. Download the image or video and attach it to an email, a text message or any chat app.'],
    ],
    occasions: ['diwali', 'holi', 'eid', 'christmas', 'new-year', 'raksha-bandhan', 'navratri', 'birthday'],
    guides: ['digital-invitation-vs-ecard-vs-evite', 'invitation-card-design-ideas', 'how-to-make-an-invitation-online', 'party-invitation-wording'],
  },

  {
    slug: 'party-invitation-maker',
    title: 'Party Invitation Maker: Online Invites with RSVP',
    description:
      'Make a party invitation online: birthday, baby shower, graduation, housewarming or anniversary. Send a card, a video or a link with RSVP. Free to start.',
    label: 'Party invitation maker',
    h1: 'Party invitation maker: online invitations with RSVP',
    intro:
      'Add who the party is for, when and where, then pick a design. You get an invitation card, a short video and a web page where guests say whether they are coming and how many. Send it by text, email or WhatsApp. Guests need no app and no account.',
    keywords: ['party invitation maker', 'online invitations with rsvp', 'birthday party invitation maker', 'digital party invitations', 'baby shower invitation maker', 'graduation party invitations', 'housewarming invitation maker'],
    designType: 'birthday',
    cta: { href: '/create?type=birthday', label: 'Make a party invitation' },
    features: [
      ['RSVP page', 'Guests reply with a headcount and food preference; you see the list update.'],
      ['One link to send', 'A short link works in a text, an email or a group chat.'],
      ['Card and video too', 'The same design as an HD image and a vertical video with music.'],
      ['Easy to change', 'New time or place? Edit the page, and the same link shows the update.'],
    ],
    steps: [
      ['Pick the party', 'Birthday, baby shower, graduation, farewell, retirement, anniversary, housewarming or your own.'],
      ['Add the details', 'Who, when, where, dress code, and a date to reply by.'],
      ['Choose a design', 'Preview each one with your own details before you decide.'],
      ['Send the link', 'Text it, email it or post it in the group, then watch the replies come in.'],
    ],
    sections: [
      {
        id: 'what-to-include',
        h2: 'What to put on a party invitation',
        paras: ['Guests should be able to answer yes or no without asking you anything. That takes six details:'],
        list: [
          'Who the party is for, and the age or milestone if there is one.',
          'The day, date, start time and, for children’s parties, the pick-up time.',
          'The full address, with a map link.',
          'Who is invited: the child only, parents too, or the whole family.',
          'What to wear or bring, and a word about gifts if you have a preference.',
          'A reply-by date, about a week before you must confirm numbers.',
        ],
      },
      {
        id: 'when-to-send',
        h2: 'When to send party invitations',
        paras: [
          'Two to three weeks ahead suits most birthdays and casual parties. Allow four weeks for a baby shower or a milestone birthday, and six or more if people will travel. Send one reminder to those who have not replied, two or three days before your reply-by date.',
        ],
      },
      {
        id: 'indian-parties',
        h2: 'Parties with an Indian side to them',
        paras: [
          'Noyta was built for Indian families, so it also covers the parties other tools miss: a godh bharai, a first birthday with a mundan, a griha pravesh, a kitty party or a Diwali evening, with wording in 12 languages. One invitation can go to friends in English, and a second, in Hindi or Tamil, to the grandparents.',
        ],
      },
    ],
    faq: [
      ['Can guests RSVP without an app or account?', 'Yes. The invitation opens in any phone or computer browser, and guests reply on the page.'],
      ['Is the party invitation maker free?', `Yes, to start. ${FREE_LINE} Upgrades are paid once per event, with no subscription.`],
      ['Can I use it outside India?', 'Yes. It works in any browser, and the invitation shows the date and local time exactly as you type them. Prices are in Indian rupees and international cards are accepted.'],
      ['Can I send it by text instead of WhatsApp?', 'Yes. Copy the link into a text message, an email or any chat app.'],
    ],
    occasions: ['birthday', 'first-birthday', 'milestone-birthday', 'baby-shower', 'graduation', 'farewell', 'retirement', 'anniversary', 'griha-pravesh', 'cocktail', 'bachelorette', 'reunion'],
    guides: ['party-invitation-wording', 'birthday-invitation-message', 'first-birthday-invitation-message', 'retirement-party-invitation-message'],
  },

  {
    slug: 'indian-wedding-e-invite-maker',
    title: 'Indian Wedding E-Invite Maker: USA, UK, Canada',
    description:
      'Indian wedding e-invites for families in the USA, UK, Canada, Australia and the Gulf: one link with every function, maps and RSVP, in English and Hindi.',
    label: 'Indian wedding e-invites abroad',
    h1: 'Indian wedding e-invites for families outside India',
    intro:
      'Guests in three countries, functions over four days, and half the list has never been to a sangeet. Put the whole wedding on one link: each function with its time, map, dress code and its own RSVP, plus a card and a video in the language each side of the family reads.',
    keywords: ['indian wedding e invite', 'indian wedding invitation online usa', 'nri wedding invitation', 'indian wedding website with rsvp', 'digital indian wedding invitation uk', 'desi wedding invitation', 'hindu wedding e invitation'],
    designType: 'wedding',
    cta: { href: '/create?type=wedding', label: 'Make a wedding e-invite' },
    features: [
      ['Every function, separate RSVPs', 'Guests answer for Haldi, Mehendi, Sangeet, the wedding and the reception one by one.'],
      ['Two languages, one set of details', 'English for friends and colleagues; Hindi, Gujarati, Punjabi, Tamil, Telugu or another for the elders.'],
      ['Personal guest links', 'Each family’s link greets them by name.'],
      ['Nothing to post', 'No overseas postage and no wait: send a link, and print a few cards where you live.'],
    ],
    steps: [
      ['Add the couple and families', 'Names and parents, with the blessing line of your faith, or none.'],
      ['List every function', 'Each with its date, time, address and dress code.'],
      ['Pick a design', 'Royal, floral, South Indian, Sikh, Nikah and modern designs; preview with your names.'],
      ['Share your way', 'WhatsApp for family in India, text or email for friends abroad.'],
    ],
    sections: [
      {
        id: 'guests-new',
        h2: 'For guests at their first Indian wedding',
        paras: [
          'Colleagues and friends want to come, but do not know what a baraat is or whether they may wear red. Use the website to tell them: one line on each function, what to wear, when to arrive, and how long it lasts. Our guide has short explanations you can copy.',
        ],
      },
      {
        id: 'two-continents',
        h2: 'One wedding, two continents',
        paras: [
          'Many families hold the wedding in one country and a reception in the other. Keep both in the same invitation as separate functions, and guests reply only for the ones they can attend. If the two guest lists hardly overlap, make two invitations instead.',
          'Write times as the local time of the venue and name the city beside it, so nobody converts twice.',
        ],
      },
      {
        id: 'when',
        h2: 'When to send it',
        paras: [
          'Send a save the date six to eight months ahead if people will book long flights or need visas, then the full invitation two to three months before. Set the reply-by date about a month before the wedding, because caterers abroad usually want final numbers earlier than in India.',
        ],
      },
    ],
    faq: [
      ['Can I make it from the USA, UK, Canada or Australia?', 'Yes. Noyta runs in the browser, and you can sign in with Google or email. Prices are in Indian rupees, and international cards are accepted.'],
      ['Can guests RSVP for only some functions?', 'Yes. Each function has its own reply, with a headcount.'],
      ['Can one invitation be in English and Hindi?', 'Each card, video or website is in one language. Make the second one from the same details by switching the language, and send each family the one they read.'],
      ['Do guests abroad need WhatsApp?', 'No. The invitation is a normal web link, so a text message or email works as well.'],
      ['Is it free?', `You can make and share it free. ${FREE_LINE} A larger wedding usually needs a one-time upgrade, because free websites show only the essentials after ${FREE_PLAN.siteVisitors} visitors.`],
    ],
    occasions: ['wedding', 'sangeet', 'mehendi', 'haldi', 'reception', 'nikah', 'anand-karaj', 'christian-wedding'],
    guides: ['indian-wedding-invitation-abroad', 'indian-wedding-rsvp-guide', 'wedding-invitation-wording', 'save-the-date-ideas'],
  },
];
