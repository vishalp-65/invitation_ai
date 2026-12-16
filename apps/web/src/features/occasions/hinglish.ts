import type { OccasionWithPage } from './routes';

/**
 * One question per occasion in Hinglish (Hindi in Roman letters), shown in the FAQ of the English
 * page: that is how many people type and speak a search ("haldi ka card kaise banaye"), and neither
 * the English nor the Devanagari copy matches it. Each answer says something specific to that
 * occasion; don't add a generic one just to fill a gap.
 */
export const HINGLISH_FAQ: Partial<Record<OccasionWithPage, [string, string]>> = {
  wedding: [
    'Shaadi ka card ya byah ka card online kaise banaye?',
    'Shaadi chuniye, ladka-ladki aur dono parivaar ke naam likhiye, phir haldi, mehendi, sangeet, shaadi aur reception ki tareekh aur jagah jodiye. Design chunte hi shaadi ka card, WhatsApp video aur website link taiyar ho jaate hain.',
  ],
  engagement: [
    'Sagai ka card kaise banaye?',
    'Sagai chuniye, dono ke naam, parivaar ke naam aur ring ceremony ka samay aur jagah likhiye. Card Hindi, English ya apni bhasha mein bana sakte hain aur WhatsApp par bhej sakte hain.',
  ],
  'griha-pravesh': [
    'Griha pravesh ka card kaise banaye, aur usme kya likhe?',
    'Naye ghar ka poora pata, puja ka muhurat aur bhoj ka samay alag-alag likhiye, saath mein parivaar ke naam. Griha pravesh ka nimantran Hindi mein taiyar ho jaata hai, aur website link par ghar ka naksha bhi khulta hai.',
  ],
  birthday: [
    'Birthday ka card ya janamdin ka nimantran kaise banaye?',
    'Birthday chuniye, naam, umar, party ki tareekh, samay aur jagah likhiye, aur chahein to photo lagaiye. Janamdin ka card, video aur RSVP link ek saath ban jaate hain, Hindi mein bhi.',
  ],
  'first-birthday': [
    'Bachche ke pehle janamdin ka card kaise banaye?',
    'First birthday chuniye, bachche ka naam aur photo daaliye, phir party ki tareekh aur jagah. Card par mata-pita ke naam zaroor likhiye, kyunki kai mehmaan unhi se pehchante hain.',
  ],
  'milestone-birthday': [
    'Papa ya mummy ke 50ve ya 60ve janamdin ka card kaise banaye?',
    'Milestone birthday chuniye, unka naam aur umar likhiye, aur nimantran bachchon ki taraf se rakhiye. Surprise party ho to card par saaf likhiye ki unhe pata nahin chalna chahiye.',
  ],
  nikah: [
    'Nikah ka card ya shaadi ka dawatnama kaise banaye?',
    'Nikah chuniye, dulha-dulhan aur walidain ke naam, nikah ka waqt aur walima ki jagah likhiye. Card Bismillah se shuru hota hai, aur Urdu, Hindi ya English mein ban sakta hai.',
  ],
  puja: [
    'Puja ya katha ka nimantran card kaise banaye?',
    'Puja chuniye, puja ka naam, parivaar ka naam, aarambh ka samay aur prasad ka samay likhiye. Aarti ka samay alag se likhna achha rehta hai, kyunki kai log usi waqt aate hain.',
  ],
  'satyanarayan-katha': [
    'Satyanarayan katha ka card kaise banaye?',
    'Satyanarayan katha chuniye, katha, aarti aur prasad ka samay aur ghar ka pata likhiye. Nimantran Hindi mein taiyar hota hai aur padosiyon ko WhatsApp par bheja ja sakta hai.',
  ],
  'naming-ceremony': [
    'Naamkaran ka card kaise banaye?',
    'Naamkaran chuniye, mata-pita aur dada-dadi ke naam, samay aur jagah likhiye. Naam pehle se batana na ho to card par “humare nanhe mehmaan ka naamkaran” likhiye aur naam rasm mein hi bataiye.',
  ],
  mundan: [
    'Mundan ka card kaise banaye?',
    'Mundan chuniye, bachche ka naam, mata-pita aur dada-dadi ke naam, sanskar ka samay aur bhoj ka samay likhiye. Mundan kisi mandir ya teerth par ho to wahan ka poora pata zaroor dijiye.',
  ],
  'baby-shower': [
    'Godh bharai ka card kaise banaye?',
    'Baby shower chuniye, hone wali maa ka naam, parivaar ke naam, tareekh aur jagah likhiye. Sirf mahilaon ka karyakram ho to card par likh dijiye, taaki kisi ko poochhna na pade.',
  ],
  anniversary: [
    'Shaadi ki saalgirah ka card kaise banaye?',
    'Anniversary chuniye, pati-patni ke naam aur kaunsi saalgirah hai (25vi, 50vi) likhiye, phir party ki tareekh aur jagah. Mummy-papa ki saalgirah ho to nimantran bachchon ki taraf se likhwaiye aur ek purani photo lagaiye.',
  ],
  reception: [
    'Reception ka card kaise banaye?',
    'Reception chuniye, navdampati ke naam, aashirwad samaroh aur bhojan ka samay aur jagah likhiye. Jo mehmaan sirf reception mein aa rahe hain, unke liye alag card banana achha rehta hai.',
  ],
  haldi: [
    'Haldi ka card kaise banaye?',
    'Haldi chuniye, dulha ya dulhan ka naam, samay aur jagah likhiye. Peele kapdon ka dress code card par hi likhiye. Haldi ka card sirf kareebi parivaar aur doston ko bhejiye, baaki sabko shaadi ka card.',
  ],
  mehendi: [
    'Mehndi ka card kaise banaye?',
    'Mehndi chuniye, dulhan ka naam, shuru hone ka samay aur jagah likhiye. Mehmaanon ko bhi mehndi lagegi to unke liye samay likh dijiye, taaki sab ek saath na pahunchein.',
  ],
  sangeet: [
    'Ladies sangeet ya sangeet ka card kaise banaye?',
    'Sangeet chuniye, dono ke naam, samay, jagah aur dress code likhiye. Parivaar ke dance performances hon to thoda pehle ka samay dijiye, kyunki sangeet aksar der se shuru hota hai.',
  ],
  'ring-ceremony': [
    'Ring ceremony ka card kaise banaye?',
    'Ring ceremony chuniye, ladka-ladki ke naam, dono parivaar, angoothi ki rasm ka samay aur dinner ka samay likhiye. Card aur video dono ek hi design mein ban jaate hain.',
  ],
  roka: [
    'Roka ka card ya message kaise banaye?',
    'Roka chuniye, dono ke naam, parivaar ke naam, samay aur ghar ka pata likhiye. Roka aksar chhota karyakram hota hai, isliye kai parivaar sirf ek image card bhejte hain.',
  ],
  tilak: [
    'Tilak ka card kaise banaye?',
    'Tilak chuniye, var ka naam, dono parivaar, tilak ka muhurat aur jagah likhiye. Kanya paksh ke aane ka samay alag se likhna mehmaanon aur gharwalon dono ke kaam aata hai.',
  ],
  upanayana: [
    'Janeu ka card kaise banaye?',
    'Thread ceremony chuniye, batuk ka naam, mata-pita aur dada-dadi ke naam, sanskar ka muhurat aur bhoj ka samay likhiye. Nimantran Hindi, Marathi ya apni bhasha mein ban jaata hai.',
  ],
  jagran: [
    'Jagran ya Mata ki chowki ka card kaise banaye?',
    'Jagran chuniye, jyot prajwalan, bhajan aur bhandare ka samay aur jagah likhiye. Jagran raat bhar chalta hai, isliye shuru hone aur aarti ka samay dono likhiye.',
  ],
  bhandara: [
    'Bhandara ka card ya message kaise banaye?',
    'Bhandara chuniye, kis uplaksh mein hai, prasad ka samay (kab se kab tak) aur jagah likhiye. Image card WhatsApp group mein bhejna sabse aasaan hai, kyunki log use aage forward karte hain.',
  ],
  'shop-opening': [
    'Dukaan ke udghatan ka card kaise banaye?',
    'Shop opening chuniye, dukaan ka naam, udghatan ka muhurat, pata aur puja ka samay likhiye. Pehle din ka koi offer ho to use bhi likh sakte hain.',
  ],
  retirement: [
    'Retirement party ka card kaise banaye?',
    'Retirement chuniye, naam, pad, kitne saal ki seva aur samaroh ki jagah likhiye. Nimantran parivaar ki taraf se bhi ho sakta hai aur office ki taraf se bhi.',
  ],
  'kitty-party': [
    'Kitty party ka invitation kaise banaye?',
    'Kitty party chuniye, theme, dress code, samay aur ghar ka pata likhiye. Games samay par shuru karne hon to der se aane par chhoti si penalty bhi mazaak mein likh sakte hain.',
  ],
  farewell: [
    'Farewell party ka card kaise banaye?',
    'Farewell chuniye, kiski vidai hai, kiski taraf se hai, tareekh, samay aur jagah likhiye. School ya college ki farewell ho to batch aur dress code bhi likhiye.',
  ],
};
