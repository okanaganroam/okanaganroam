// Words for the full easy setup (2026-11-09), English and French. One question per screen, plain words, buttons that
// say exactly what they do. {placeholders} are filled in by the page script. Approved mockup:
// drafts/easy-setup-mockup-2026-11-09/full-setup.html (v5).
'use strict';

const en = {
  title: 'Set up your page', exit: 'Exit setup', back: '← Back', skip: 'Skip this for now', step: 'Step {n} of {total}', allDone: 'All done',
  hi: 'Hi {name} 👋', hiLead: 'Let’s get your page ready, one question at a time. About 10 minutes. You can stop any time and carry on later.', start: 'Start',
  welcome: 'Welcome back 👋', welcomeLead: 'Here’s what you’ve done so far.', carryOn: 'Carry on', draftWaiting: 'You have unsaved changes from earlier', stDraft: 'unsaved changes from earlier', stMenuDraft: '{n} prices saved, not sent yet', stMenuDraft1: '1 price saved, not sent yet', nextIs: 'Next: {step}', seeFinish: 'See how your page looks',
  st: { live: 'on your page', day: 'on your page within a day', email: 'waiting for your email', skip: 'skipped', later: 'next time you’re at your place', none: 'not done yet', half: 'hours saved, holidays and closures still to do' },
  labels: {
    basics: 'Address, phone and website', hours: 'Hours', season: 'Seasons', closures: 'Holidays and closures', spend: 'Price per person', cuisine: 'What you serve',
    photos: 'Photos', menu: 'Menu', offer: 'What you offer', happy: 'Happy hour', specials: 'Weekly specials', music: 'Weekly events', story: 'Your story',
    book: 'Booking', takeout: 'Takeout', known: 'Known for', groups: 'Groups', instagram: 'Instagram', facebook: 'Facebook', door: 'Your front door',
  },
  savedTitle: 'Saved', savedLive: 'It’s on your page now.', savedDay: 'It’ll show on your page within a day.', emailTitle2: 'Thanks!', savedEmail: 'Great. Once you’ve emailed it, we’ll add it within a day.',
  laterTitle: 'No problem', savedLater: 'We’ll remind you next time. You can do it any time from your page settings.',
  changeAnswer: 'Change an answer',
  nextStep: 'Next: {step}', finish: 'Finish', alreadyDone: '✓ Saved. You can change it here.',
  failed: 'That didn’t go through. Please check your connection and try again.', tooFast: 'You’ve saved a lot in a short time, so saving is paused for a few minutes. Nothing you entered is lost: please wait a little and tap the button again.', tryAgain: 'Try again', sending: 'Sending…',
  yes: 'Yes', no: 'No', putBack: 'Put it back', example: 'For example: {x}', remove: 'Remove',
  basicsQ: 'Is this your address, phone and website?', address: 'Address', phone: 'Phone', website: 'Website', noWebsiteYet: 'No website yet', noWebsiteSaid: 'You don’t have a website', yesRight: 'Yes, that’s right', changeThem: 'Change them',
  basicsEditQ: 'Change your address, phone or website', streetLabel: 'Street address', phoneLabel: 'Phone number', websiteLabel: 'Website', websiteEx: 'For example: yourbusiness.com', noWebsiteBtn: 'We don’t have a website', websiteBad: 'Please check the web address, for example yourbusiness.com', saveThese: 'Save these', noChange: 'Nothing changed. If they’re right, tap Back and then “Yes, that’s right”.',
  hoursQ: 'Are these still your hours?', hoursQNone: 'What are your hours?', closed: 'Closed', open: 'Open', hoursEditQ: 'Change your hours', hoursEditLead: 'Tap a time to change it.',
  sameAs: 'Same as {day}', opens: '{day} opens', closes: '{day} closes', to: 'to', saveHours: 'Save my hours', needOpenDay: 'Please set at least one day you’re open.',
  winterQ: 'Different hours part of the year?', winterHint: 'For example, shorter winter hours from November to April.', whichMonths: 'Which months?', hoursThen: 'Hours in those months',
  winterNeedMonths: 'Please tap the months for your other hours.', noHours: 'We don’t have your hours yet. Tap “Add my hours” to add them.', addHours: 'Add my hours',
  seasonQ: 'Do you close for part of the year?', seasonLead: 'For example, open May to October, or closed in January.', allYear: 'No, we’re open all year', partYear: 'Yes, we close for part of the year',
  monthsQ: 'Which months are you open?', monthsLead: 'Tap every month you’re open. When you’re closed, your page says “Closed for the season” and when you reopen.', saveSeason: 'Save my season',
  monthsInRow: 'Please pick months in a row, like May to October.', monthsNeed: 'Please tap the months you’re open.',
  closuresQ: 'Any days you’ll be closed coming up?', closuresLead: 'Tap the holidays you’re closed. They show as closed on your page on those days.', anotherDay: '+ Another day or dates',
  saveClosures: 'Save my closures', nothingComing: 'No, nothing coming up', closeAddQ: 'When are you closed?', closeAddLead: 'For renovations, a private event or a holiday that’s not on the list.',
  firstDay: 'First day closed', lastDay: 'Last day closed (if more than one day)', why: 'Why? (optional, shown on your page)', whyEx: 'Closed for renovations. Back on March 1.', whyLong: 'Please keep “Why?” to {max} characters, so it fits on your page ({n} too many).', addDates: 'Add these dates', needFirst: 'Please pick the first day you’re closed.',
  holidays: { xmasEve: 'Christmas Eve', xmas: 'Christmas Day', boxing: 'Boxing Day', nye: 'New Year’s Eve', nyd: 'New Year’s Day', family: 'Family Day', goodFri: 'Good Friday', easterMon: 'Easter Monday' },
  spendQ: 'About how much does one person spend?', spendLead: 'One main and a soft drink, before tax and tip.', spendGuess: 'We guessed ${n} from your menu.', less: 'Less', more: 'More', spendYes: 'Yes, about ${n}',
  cuisineQ: 'What kind of food do you serve?', cuisineLead: 'Pick up to 3.', picked: 'Picked: {list}', showMore: 'Don’t see yours? Show more kinds of food', typeToFind: 'Or type to find it',
  findEx: 'For example: Thai', notOnList: 'Not on the list? Pick the closest, or type it in your story.', pickOne: 'Please tap at least one kind of food, or tap Skip.', upTo3: 'You can pick up to 3. Tap one you picked to remove it.', cuisineNext: 'Next: what kind of place',
  placeQ: 'What kind of place is it?', placeLead: 'Pick the one that fits best.', placeNeed: 'Please tap the one that fits best.', saveFood: 'Save',
  photosQ: 'Add photos of your place', photosLead: 'Your food, your room, your patio. Three photos is perfect.', take: 'Take a photo', takeSub: 'Opens your camera', choose: 'Choose from my photos', choosePhoto: 'Choose a photo',
  photosSent: '✓ {n} photos sent. They’ll show on your page within a day.', photosMore: 'Want to add more photos?', photosNoMore: 'No, next: your menu',
  reviewQ: 'Your photos', reviewLead: 'Tap ✕ to remove one. Tap “Make main photo” to pick the big one at the top of your page.',
  removePhoto: 'Remove photo {n}', makeMain: 'Make main photo', isMain: '★ Main photo', tooSmall: 'This one is too small. Try another.', cantOpen: 'We couldn’t open this one. Try another.',
  wontAdd: 'Won’t be added', addAnother: '+ Add another photo', rights: 'These are my photos and Okanagan Roam can use them.', needRights: 'Please tick this box first, so we can use your photos.',
  needPhoto: 'Please add a photo first. The small one is too small to use.', sendOne: 'Send this photo', sendMany: 'Send these {n} photos', adding: 'Sending photo {i} of {n}…', tooMany: 'That’s plenty for now. We kept the first {n}.',
  menuQ: 'How should we add your menu?', menuLead: 'Pick the easiest one for you.', menuSent: '✓ Your menu is sent.',
  upload: 'Upload my menu', uploadSub: 'A PDF or photos from your phone or computer', snap: 'Take photos of my menu', snapSub: 'Snap each page', web: 'My menu is on my website', emailIt: 'Email it to us',
  upQ: 'Upload your menu', upQSome: 'Your menu', upLead: 'Pick the file your menu is in. A PDF or photos both work.', upLeadSome: 'Got another file? Add it. If not, send it.',
  upPick: 'Choose my menu file', upMore: 'Add another file', removeFile: 'Remove {name}', sendMenu: 'Send my menu ✓',
  camQ: 'Snap your first page', camLead: 'Hold your phone over the menu so the whole page fits.', camGot1: 'Got page 1', camGotN: 'Got {n} pages', camLeadSome: 'Got another page? Add it. Tap ✕ to retake one.',
  camTake: 'Take a photo', camMore: 'Add another page', page: 'Menu page {n}', removePage: 'Remove page {n}',
  webQ: 'Is this where your menu is?', webLead: 'We filled in your website’s address. If your menu has its own page, type its name after the last /, like /menu.', webLabel: 'Menu web address', useAddress: 'Use this address', webEmpty: 'Please type the address of your menu, like www.yourplace.com/menu.',
  emailQ: 'Email your menu to us', emailLead: 'Send a photo or a PDF of your menu. Put “{name}” in the subject.', openMail: 'Open my email', openMailSub: 'Starts an email to us', copy: 'Copy', copied: 'Copied ✓', selected: 'Selected. Press and hold to copy.', willEmail: 'I’ll email it',
  mailSubject: 'Menu for {name}',
  fileTooBig: '{name} is too big. Try photos instead.', pageSmall: 'This page is a bit small to read. Try taking it a little closer.', tooManyPages: 'That’s {n} pages, the most we can take at once.',
  offerQ: 'Tap everything that’s true', offerLead: 'Visitors use these to find places like yours.', saveOffer: 'Save these',
  offers: { patio: 'Patio', kid_friendly: 'Kids welcome', dog_friendly: 'Dogs welcome', vegan: 'Vegan options', vegetarian: 'Vegetarian options', gluten_free: 'Gluten-free options', nonalcoholic: 'Non-alcoholic drinks', lake_view: 'Lake view', sports_tv: 'Sports on TV', live_music: 'Live music', great_groups: 'Great for groups', happy_hour: 'Happy hour' },
  dogQ: 'Where are dogs allowed?', dogEx: 'Dogs welcome on the patio, not inside. Water bowls at the door.',
  happyQ: 'Do you have a happy hour?', happyYes: 'Yes, we do', howQ: 'How would you like to tell us?', howLead: 'Pick the easiest one for you.',
  happyUp: 'Upload my happy hour menu', specialsUp: 'Upload my specials', upSub: 'A PDF or a photo from your phone', happyPhoto: 'Take a photo of it', specialsPhoto: 'Take a photo of them', photoSub: 'Like a sign, a chalkboard or a table card',
  happyWeb: 'It’s on my website', specialsWeb: 'They’re on my website', happyType: 'Type it in', happyTypeSub: 'Days, times and what’s on', specialsType: 'Type them in', specialsTypeSub: 'One for each day if you like',
  sheetHappyQ: 'Your happy hour menu', sheetSpecialsQ: 'Your specials', sheetLead: 'A PDF, a photo of a sign, a table card or a chalkboard all work. We’ll type it up for you.', sheetLeadSome: 'Got another one? Add it. Otherwise send it.',
  chooseFile: 'Choose a file', sendIt: 'Send it',
  webWhereQ: 'Where on your website?', webWhereHappy: 'We filled in your website. If your happy hour is on another page, add to the end.', webWhereSpecials: 'We filled in your website. If your specials are on another page, add to the end.',
  webExHappy: '{site}/happy-hour', webExSpecials: '{site}/specials', webCopy: 'We’ll copy it onto your page',
  happyTypeQ: 'Your happy hours', happyTypeLead: 'Different days or times? Add one for each.', happyN: 'Happy hour {n}', whichDays: 'Which days?', whatTime: 'What time?', starts: 'Starts', ends: 'Ends',
  whatsOn: 'What’s on special?', whatsOnEx: '$6 pints and half-price apps', happyEx: 'Mon–Thu 3–5 PM, $6 pints. Fri 2–6 PM, $5 wings.', addHappy: '+ Add another happy hour', saveHappy: 'Save my happy hours',
  needDays: 'Please tap at least one day for each one.', twoPerDay: 'A day can have at most two happy hours. Please check {day}.',
  specialsQ: 'Any weekly specials?', specialsLead: 'Like Taco Tuesday or Wing Wednesday. You can add one for every day.',
  specialsTypeQ: 'Your weekly specials', upTo7: 'Add as many as you have, up to 7.', specialN: 'Special {n}', whichDaysOr: 'Which day or days?', whatIsIt: 'What is it?', specialEx: 'Taco Tuesday, 3 tacos',
  priceIf: 'Price, if there is one', priceEx: '$12', addSpecial: '+ Add another special', saveSpecials: 'Save my specials', needText: 'Please say what each one is.',
  musicQ: 'Anything on each week?', musicLead: 'Like trivia, live music, karaoke, open mic, comedy, bingo, paint night or a run club.',
  musicTypeQ: 'Your weekly events', eventN: 'Event {n}', whatEvent: 'What is it? Tap one or type your own.', eventEx: 'Trivia night, 7 PM, free to play', whichNights: 'Which day or days?', byAppt: 'By appointment', addEvent: '+ Add another event', saveEvents: 'Save my events',
  kinds: { trivia: 'Trivia', live_music: 'Live music', karaoke: 'Karaoke', open_mic: 'Open mic', comedy: 'Comedy', bingo: 'Bingo', paint: 'Paint night', run_club: 'Run club', dj: 'DJ night', games: 'Game night', sports: 'Sports night', tour: 'Tour', class: 'Class', other: 'Something else' },
  storyQ: 'Tell visitors about your place', storyLead: 'A few sentences in your own words.', storyLabel: 'About your place', storyCount: '{n} of 120 letters', storyGood: '{n} letters ✓ Great', storyEx: 'A family bistro on the lake. We make our pasta by hand and the patio catches the sunset.', storyShort: 'Please write a little more, at least 30 letters.', saveThis: 'Save this',
  bookQ: 'Do people need to book a table?', bookYes: 'Yes, they book', bookHowQ: 'How do people book?', bookEx: 'Call us or book on our website',
  takeoutQ: 'Do you do takeout or delivery?', takeoutHowQ: 'How do people order?', takeoutEx: 'Call to order, or on DoorDash',
  knownQ: 'What are you known for?', knownLead: 'One line is perfect.', knownEx: 'Wood-fired pizza and the lakeside patio',
  groupsQ: 'Can you take big groups?', groupsHowQ: 'Anything groups should know?', groupsEx: 'Groups of 10 or more, please call ahead', needLine: 'Please type a short line, or tap Back.',
  igQ: 'Are you on Instagram?', igLead: 'Type your Instagram name, like @{handle}.', igLabel: 'Instagram name', igNo: 'We’re not on Instagram',
  fbQ: 'Are you on Facebook?', fbLead: 'Paste the link to your Facebook page.', fbLabel: 'Facebook page', fbNo: 'We’re not on Facebook', saveBtn: 'Save', needValue: 'Please type it in, or tap “{no}”.',
  doorQ: 'Help people find your front door', doorLead: 'Visitors using our Roam Now map walk right to your door. It takes one photo, taken outside your place.',
  doorHere: 'Are you at your restaurant right now?', imHere: 'Yes, I’m here', notNow: 'Not right now', notNowSub: 'We’ll remind you next time',
  doorPhotoQ: 'Take a photo of your front door', doorPhotoLead: 'Stand on the sidewalk so the door and your sign are in the picture. Your device will ask to share your location, so visitors get directions to this spot.',
  takeAgain: 'Take it again', checkPin: 'Next: check the pin', pinQ: 'Is the pin on your door?', pinLead: 'If not, drag it to your door.', finding: 'Finding your location…', noGps: 'We couldn’t get your location. Drag the pin to your door.',
  doorRights: 'I took this photo or have permission to share it, and Okanagan Roam may show it to help visitors find this business.', doorRightsNeed: 'Please tick the box first.', doorSend: 'Yes, send it', needPin: 'Please wait for the map, or drag the pin to your door.',
  finishQ: 'You’re all set!', pctNow: 'Your page is {n}% complete', pctSoon: 'About {n}% once we add what you sent, usually within a day.', pctDone: 'Everything is done. Thank you!', niceWork: 'Nice work.',
  toReach: 'To reach 100%', laterSub: 'Next time you’re at your place', howLooks: 'Here’s how your page will look:', seePage: 'See my page', backSettings: 'Back to my page settings',
  badgeEarn: 'Reach 100% to earn the Complete & Verified badge for your page.', badgeEarned: '🎉 You earned the Complete & Verified badge.', badgePaused: 'Your Complete & Verified badge is paused. Confirm your hours to bring it back.',
  aPerson: 'about ${n} a person', noJs: 'Please turn on JavaScript, or email your details to',
  menuNote: 'Sent from the easy setup. Please turn these pages into our menu.', sheetNote: 'Sent from the easy setup: our {what}. Please add it to our page.', sheetWebNote: 'Our {what} is on our website: {url}',
  whatHappy: 'happy hour', whatSpecials: 'weekly specials',
};

const fr = {
  title: 'Configurez votre page', exit: 'Quitter', back: '← Retour', skip: 'Passer pour l’instant', step: 'Étape {n} sur {total}', allDone: 'Terminé',
  hi: 'Bonjour {name} 👋', hiLead: 'Préparons votre page, une question à la fois. Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.', start: 'Commencer',
  welcome: 'Bon retour 👋', welcomeLead: 'Voici ce que vous avez déjà fait.', carryOn: 'Continuer', draftWaiting: 'Vous avez des changements non enregistrés', stDraft: 'changements non enregistrés', stMenuDraft: '{n} prix enregistrés, pas encore envoyés', stMenuDraft1: '1 prix enregistré, pas encore envoyé', nextIs: 'Suivant : {step}', seeFinish: 'Voir à quoi ressemble votre page',
  st: { live: 'sur votre page', day: 'sur votre page d’ici un jour', email: 'en attente de votre courriel', skip: 'passé', later: 'la prochaine fois que vous serez sur place', none: 'pas encore fait', half: 'heures enregistrées, jours fériés et fermetures à faire' },
  labels: {
    basics: 'Adresse, téléphone et site Web', hours: 'Heures', season: 'Saisons', closures: 'Jours fériés et fermetures', spend: 'Prix par personne', cuisine: 'Ce que vous servez',
    photos: 'Photos', menu: 'Menu', offer: 'Ce que vous offrez', happy: '5 à 7', specials: 'Spéciaux de la semaine', music: 'Événements de la semaine', story: 'Votre histoire',
    book: 'Réservations', takeout: 'À emporter', known: 'Reconnu pour', groups: 'Groupes', instagram: 'Instagram', facebook: 'Facebook', door: 'Votre porte d’entrée',
  },
  savedTitle: 'Enregistré', savedLive: 'C’est sur votre page maintenant.', savedDay: 'Cela s’affichera sur votre page d’ici un jour.', emailTitle2: 'Merci!', savedEmail: 'Parfait. Dès que vous l’aurez envoyé, nous l’ajouterons d’ici un jour.',
  laterTitle: 'Aucun problème', savedLater: 'Nous vous le rappellerons la prochaine fois. Vous pouvez le faire à tout moment depuis les réglages de votre page.',
  changeAnswer: 'Modifier une réponse',
  nextStep: 'Suivant : {step}', finish: 'Terminer', alreadyDone: '✓ Enregistré. Vous pouvez le modifier ici.',
  failed: 'Cela n’a pas fonctionné. Vérifiez votre connexion et réessayez.', tooFast: 'Vous avez enregistré beaucoup de choses en peu de temps : l’enregistrement est en pause quelques minutes. Rien de ce que vous avez entré n’est perdu. Patientez un peu, puis touchez de nouveau le bouton.', tryAgain: 'Réessayer', sending: 'Envoi…',
  yes: 'Oui', no: 'Non', putBack: 'Remettre comme avant', example: 'Par exemple : {x}', remove: 'Retirer',
  basicsQ: 'Est-ce bien votre adresse, votre téléphone et votre site Web?', address: 'Adresse', phone: 'Téléphone', website: 'Site Web', noWebsiteYet: 'Pas encore de site Web', noWebsiteSaid: 'Vous n’avez pas de site Web', yesRight: 'Oui, c’est exact', changeThem: 'Les modifier',
  basicsEditQ: 'Modifier votre adresse, votre téléphone ou votre site Web', streetLabel: 'Adresse', phoneLabel: 'Numéro de téléphone', websiteLabel: 'Site Web', websiteEx: 'Par exemple : votreentreprise.com', noWebsiteBtn: 'Nous n’avons pas de site Web', websiteBad: 'Vérifiez l’adresse Web, par exemple votreentreprise.com', saveThese: 'Enregistrer', noChange: 'Rien n’a changé. S’ils sont exacts, touchez Retour puis « Oui, c’est exact ».',
  hoursQ: 'Est-ce que ce sont toujours vos heures?', hoursQNone: 'Quelles sont vos heures d’ouverture?', closed: 'Fermé', open: 'Ouvert', hoursEditQ: 'Modifier vos heures', hoursEditLead: 'Touchez une heure pour la changer.',
  sameAs: 'Comme {day}', opens: '{day} ouverture', closes: '{day} fermeture', to: 'à', saveHours: 'Enregistrer mes heures', needOpenDay: 'Indiquez au moins un jour d’ouverture.',
  winterQ: 'D’autres heures une partie de l’année?', winterHint: 'Par exemple, des heures d’hiver plus courtes de novembre à avril.', whichMonths: 'Quels mois?', hoursThen: 'Heures pendant ces mois',
  winterNeedMonths: 'Touchez les mois de vos autres heures.', noHours: 'Nous n’avons pas encore vos heures. Touchez « Ajouter mes heures » pour les ajouter.', addHours: 'Ajouter mes heures',
  seasonQ: 'Fermez-vous une partie de l’année?', seasonLead: 'Par exemple, ouvert de mai à octobre, ou fermé en janvier.', allYear: 'Non, nous sommes ouverts toute l’année', partYear: 'Oui, nous fermons une partie de l’année',
  monthsQ: 'Quels mois êtes-vous ouvert?', monthsLead: 'Touchez chaque mois où vous êtes ouvert. Quand vous êtes fermé, votre page indique « Fermé pour la saison » et la date de réouverture.', saveSeason: 'Enregistrer ma saison',
  monthsInRow: 'Choisissez des mois qui se suivent, comme de mai à octobre.', monthsNeed: 'Touchez les mois où vous êtes ouvert.',
  closuresQ: 'Des jours de fermeture à venir?', closuresLead: 'Touchez les jours fériés où vous êtes fermé. Ils s’affichent comme fermés sur votre page ces jours-là.', anotherDay: '+ Une autre date',
  saveClosures: 'Enregistrer mes fermetures', nothingComing: 'Non, rien à venir', closeAddQ: 'Quand êtes-vous fermé?', closeAddLead: 'Pour des rénovations, un événement privé ou un jour férié qui n’est pas sur la liste.',
  firstDay: 'Premier jour de fermeture', lastDay: 'Dernier jour de fermeture (si plus d’un jour)', why: 'Pourquoi? (facultatif, affiché sur votre page)', whyEx: 'Fermé pour rénovations. De retour le 1er mars.', whyLong: 'Gardez « Pourquoi? » à {max} caractères, pour qu’il tienne sur votre page ({n} de trop).', addDates: 'Ajouter ces dates', needFirst: 'Choisissez le premier jour de fermeture.',
  holidays: { xmasEve: 'Veille de Noël', xmas: 'Noël', boxing: 'Lendemain de Noël', nye: 'Veille du jour de l’An', nyd: 'Jour de l’An', family: 'Jour de la famille', goodFri: 'Vendredi saint', easterMon: 'Lundi de Pâques' },
  spendQ: 'Environ combien dépense une personne?', spendLead: 'Un plat principal et une boisson sans alcool, avant taxes et pourboire.', spendGuess: 'D’après votre menu, nous avons estimé {n} $.', less: 'Moins', more: 'Plus', spendYes: 'Oui, environ {n} $',
  cuisineQ: 'Quel genre de cuisine servez-vous?', cuisineLead: 'Choisissez-en jusqu’à 3.', picked: 'Choisi : {list}', showMore: 'Vous ne la voyez pas? Afficher plus de cuisines', typeToFind: 'Ou tapez pour la trouver',
  findEx: 'Par exemple : thaï', notOnList: 'Pas dans la liste? Choisissez la plus proche, ou écrivez-la dans votre histoire.', pickOne: 'Touchez au moins une cuisine, ou touchez Passer.', upTo3: 'Vous pouvez en choisir 3. Touchez-en une choisie pour la retirer.', cuisineNext: 'Suivant : le genre d’endroit',
  placeQ: 'Quel genre d’endroit est-ce?', placeLead: 'Choisissez celui qui convient le mieux.', placeNeed: 'Touchez celui qui convient le mieux.', saveFood: 'Enregistrer',
  photosQ: 'Ajoutez des photos de votre établissement', photosLead: 'Vos plats, votre salle, votre terrasse. Trois photos, c’est parfait.', take: 'Prendre une photo', takeSub: 'Ouvre votre appareil photo', choose: 'Choisir dans mes photos', choosePhoto: 'Choisir une photo',
  photosSent: '✓ {n} photos envoyées. Elles s’afficheront sur votre page d’ici un jour.', photosMore: 'Voulez-vous ajouter d’autres photos?', photosNoMore: 'Non, suivant : votre menu',
  reviewQ: 'Vos photos', reviewLead: 'Touchez ✕ pour en retirer une. Touchez « Photo principale » pour choisir la grande photo en haut de votre page.',
  removePhoto: 'Retirer la photo {n}', makeMain: 'Photo principale', isMain: '★ Photo principale', tooSmall: 'Celle-ci est trop petite. Essayez-en une autre.', cantOpen: 'Nous n’avons pas pu ouvrir celle-ci. Essayez-en une autre.',
  wontAdd: 'Ne sera pas ajoutée', addAnother: '+ Ajouter une autre photo', rights: 'Ce sont mes photos et Okanagan Roam peut les utiliser.', needRights: 'Cochez d’abord cette case pour que nous puissions utiliser vos photos.',
  needPhoto: 'Ajoutez d’abord une photo. La petite est trop petite.', sendOne: 'Envoyer cette photo', sendMany: 'Envoyer ces {n} photos', adding: 'Envoi de la photo {i} sur {n}…', tooMany: 'C’est assez pour l’instant. Nous avons gardé les {n} premières.',
  menuQ: 'Comment ajouter votre menu?', menuLead: 'Choisissez ce qui est le plus simple pour vous.', menuSent: '✓ Votre menu est envoyé.',
  upload: 'Téléverser mon menu', uploadSub: 'Un PDF ou des photos de votre téléphone ou ordinateur', snap: 'Photographier mon menu', snapSub: 'Une photo par page', web: 'Mon menu est sur mon site Web', emailIt: 'Vous l’envoyer par courriel',
  upQ: 'Téléversez votre menu', upQSome: 'Votre menu', upLead: 'Choisissez le fichier de votre menu. Un PDF ou des photos, les deux fonctionnent.', upLeadSome: 'Un autre fichier? Ajoutez-le. Sinon, envoyez-le.',
  upPick: 'Choisir le fichier de mon menu', upMore: 'Ajouter un autre fichier', removeFile: 'Retirer {name}', sendMenu: 'Envoyer mon menu ✓',
  camQ: 'Photographiez la première page', camLead: 'Tenez votre téléphone au-dessus du menu pour que toute la page soit visible.', camGot1: 'Page 1 reçue', camGotN: '{n} pages reçues', camLeadSome: 'Une autre page? Ajoutez-la. Touchez ✕ pour en reprendre une.',
  camTake: 'Prendre une photo', camMore: 'Ajouter une autre page', page: 'Page de menu {n}', removePage: 'Retirer la page {n}',
  webQ: 'Votre menu est-il à cette adresse?', webLead: 'Nous avons inscrit l’adresse de votre site Web. Si votre menu a sa propre page, tapez son nom après le dernier /, comme /menu.', webLabel: 'Adresse Web du menu', useAddress: 'Utiliser cette adresse', webEmpty: 'Écrivez l’adresse de votre menu, comme www.votreendroit.com/menu.',
  emailQ: 'Envoyez-nous votre menu', emailLead: 'Envoyez une photo ou un PDF de votre menu. Indiquez « {name} » dans l’objet.', openMail: 'Ouvrir mon courriel', openMailSub: 'Commence un courriel à notre adresse', copy: 'Copier', copied: 'Copié ✓', selected: 'Sélectionné. Appuyez longuement pour copier.', willEmail: 'Je vais l’envoyer',
  mailSubject: 'Menu de {name}',
  fileTooBig: '{name} est trop gros. Essayez plutôt des photos.', pageSmall: 'Cette page est un peu petite pour être lue. Essayez de la prendre de plus près.', tooManyPages: 'Cela fait {n} pages, le maximum à la fois.',
  offerQ: 'Touchez tout ce qui est vrai', offerLead: 'Les visiteurs s’en servent pour trouver des endroits comme le vôtre.', saveOffer: 'Enregistrer',
  offers: { patio: 'Terrasse', kid_friendly: 'Enfants bienvenus', dog_friendly: 'Chiens bienvenus', vegan: 'Options véganes', vegetarian: 'Options végétariennes', gluten_free: 'Options sans gluten', nonalcoholic: 'Boissons sans alcool', lake_view: 'Vue sur le lac', sports_tv: 'Sports à la télé', live_music: 'Musique en direct', great_groups: 'Idéal pour les groupes', happy_hour: '5 à 7' },
  dogQ: 'Où les chiens sont-ils permis?', dogEx: 'Chiens bienvenus sur la terrasse, pas à l’intérieur. Bols d’eau à l’entrée.',
  happyQ: 'Avez-vous un 5 à 7?', happyYes: 'Oui', howQ: 'Comment voulez-vous nous le dire?', howLead: 'Choisissez ce qui est le plus simple pour vous.',
  happyUp: 'Téléverser mon menu du 5 à 7', specialsUp: 'Téléverser mes spéciaux', upSub: 'Un PDF ou une photo de votre téléphone', happyPhoto: 'Le photographier', specialsPhoto: 'Les photographier', photoSub: 'Comme une affiche, un tableau ou un chevalet de table',
  happyWeb: 'C’est sur mon site Web', specialsWeb: 'Ils sont sur mon site Web', happyType: 'L’écrire', happyTypeSub: 'Jours, heures et spéciaux', specialsType: 'Les écrire', specialsTypeSub: 'Un par jour si vous voulez',
  sheetHappyQ: 'Votre menu du 5 à 7', sheetSpecialsQ: 'Vos spéciaux', sheetLead: 'Un PDF, une photo d’affiche, de chevalet ou de tableau, tout fonctionne. Nous le retranscrirons pour vous.', sheetLeadSome: 'Un autre? Ajoutez-le. Sinon, envoyez-le.',
  chooseFile: 'Choisir un fichier', sendIt: 'Envoyer',
  webWhereQ: 'Où sur votre site Web?', webWhereHappy: 'Nous avons inscrit votre site Web. Si votre 5 à 7 est sur une autre page, ajoutez la fin de l’adresse.', webWhereSpecials: 'Nous avons inscrit votre site Web. Si vos spéciaux sont sur une autre page, ajoutez la fin de l’adresse.',
  webExHappy: '{site}/5-a-7', webExSpecials: '{site}/speciaux', webCopy: 'Nous le reporterons sur votre page',
  happyTypeQ: 'Vos 5 à 7', happyTypeLead: 'Des jours ou des heures différents? Ajoutez-en un pour chacun.', happyN: '5 à 7 nº {n}', whichDays: 'Quels jours?', whatTime: 'À quelle heure?', starts: 'Début', ends: 'Fin',
  whatsOn: 'Quels sont les spéciaux?', whatsOnEx: 'Pintes à 6 $ et entrées à moitié prix', happyEx: 'Lun.–jeu. 15 h–17 h, pintes à 6 $. Ven. 14 h–18 h, ailes à 5 $.', addHappy: '+ Ajouter un autre 5 à 7', saveHappy: 'Enregistrer mes 5 à 7',
  needDays: 'Touchez au moins un jour pour chacun.', twoPerDay: 'Un jour peut avoir au plus deux 5 à 7. Vérifiez {day}.',
  specialsQ: 'Des spéciaux chaque semaine?', specialsLead: 'Comme le mardi tacos ou le mercredi ailes. Vous pouvez en ajouter un pour chaque jour.',
  specialsTypeQ: 'Vos spéciaux de la semaine', upTo7: 'Ajoutez-en autant que vous en avez, jusqu’à 7.', specialN: 'Spécial {n}', whichDaysOr: 'Quel jour ou quels jours?', whatIsIt: 'Qu’est-ce que c’est?', specialEx: 'Mardi tacos, 3 tacos',
  priceIf: 'Prix, s’il y en a un', priceEx: '12 $', addSpecial: '+ Ajouter un autre spécial', saveSpecials: 'Enregistrer mes spéciaux', needText: 'Indiquez ce qu’est chacun.',
  musicQ: 'Quelque chose chaque semaine?', musicLead: 'Comme un quiz, de la musique en direct, du karaoké, une scène ouverte, de l’humour, du bingo, une soirée peinture ou un club de course.',
  musicTypeQ: 'Vos événements de la semaine', eventN: 'Événement {n}', whatEvent: 'Qu’est-ce que c’est? Touchez-en un ou écrivez le vôtre.', eventEx: 'Soirée quiz, 19 h, gratuit', whichNights: 'Quel jour ou quels jours?', byAppt: 'Sur rendez-vous', addEvent: '+ Ajouter un autre événement', saveEvents: 'Enregistrer mes événements',
  kinds: { trivia: 'Quiz', live_music: 'Musique en direct', karaoke: 'Karaoké', open_mic: 'Scène ouverte', comedy: 'Humour', bingo: 'Bingo', paint: 'Soirée peinture', run_club: 'Club de course', dj: 'Soirée DJ', games: 'Soirée jeux', sports: 'Soirée sports', tour: 'Visite', class: 'Atelier', other: 'Autre chose' },
  storyQ: 'Parlez de votre établissement aux visiteurs', storyLead: 'Quelques phrases dans vos mots.', storyLabel: 'À propos de votre établissement', storyCount: '{n} sur 120 lettres', storyGood: '{n} lettres ✓ Parfait', storyEx: 'Un bistro familial au bord du lac. Nos pâtes sont faites à la main et la terrasse profite du coucher de soleil.', storyShort: 'Écrivez-en un peu plus, au moins 30 lettres.', saveThis: 'Enregistrer',
  bookQ: 'Faut-il réserver une table?', bookYes: 'Oui, on réserve', bookHowQ: 'Comment réserver?', bookEx: 'Appelez-nous ou réservez sur notre site Web',
  takeoutQ: 'Faites-vous des commandes à emporter ou la livraison?', takeoutHowQ: 'Comment commander?', takeoutEx: 'Appelez pour commander, ou sur DoorDash',
  knownQ: 'Pour quoi êtes-vous reconnu?', knownLead: 'Une ligne, c’est parfait.', knownEx: 'Pizza au four à bois et terrasse au bord du lac',
  groupsQ: 'Pouvez-vous accueillir de grands groupes?', groupsHowQ: 'Quelque chose à savoir pour les groupes?', groupsEx: 'Groupes de 10 ou plus, appelez à l’avance', needLine: 'Écrivez une courte ligne, ou touchez Retour.',
  igQ: 'Êtes-vous sur Instagram?', igLead: 'Écrivez votre nom Instagram, comme @{handle}.', igLabel: 'Nom Instagram', igNo: 'Nous ne sommes pas sur Instagram',
  fbQ: 'Êtes-vous sur Facebook?', fbLead: 'Collez le lien de votre page Facebook.', fbLabel: 'Page Facebook', fbNo: 'Nous ne sommes pas sur Facebook', saveBtn: 'Enregistrer', needValue: 'Écrivez-le, ou touchez « {no} ».',
  doorQ: 'Aidez les gens à trouver votre porte', doorLead: 'Les visiteurs qui utilisent la carte Roam Now marchent jusqu’à votre porte. Il suffit d’une photo, prise devant votre établissement.',
  doorHere: 'Êtes-vous à votre restaurant en ce moment?', imHere: 'Oui, j’y suis', notNow: 'Pas maintenant', notNowSub: 'Nous vous le rappellerons',
  doorPhotoQ: 'Prenez une photo de votre porte d’entrée', doorPhotoLead: 'Placez-vous sur le trottoir pour que la porte et votre enseigne soient sur la photo. Votre téléphone demandera votre position, pour guider les visiteurs jusqu’ici.',
  takeAgain: 'La reprendre', checkPin: 'Suivant : vérifier l’épingle', pinQ: 'L’épingle est-elle sur votre porte?', pinLead: 'Sinon, glissez-la jusqu’à votre porte.', finding: 'Recherche de votre position…', noGps: 'Impossible d’obtenir votre position. Glissez l’épingle jusqu’à votre porte.',
  doorRights: 'J’ai pris cette photo ou j’ai la permission de la partager, et Okanagan Roam peut l’afficher pour aider les visiteurs à trouver ce commerce.', doorRightsNeed: 'Cochez d’abord la case.', doorSend: 'Oui, l’envoyer', needPin: 'Attendez la carte, ou glissez l’épingle jusqu’à votre porte.',
  finishQ: 'C’est terminé!', pctNow: 'Votre page est complète à {n} %', pctSoon: 'Environ {n} % une fois ce que vous avez envoyé ajouté, en général d’ici un jour.', pctDone: 'Tout est fait. Merci!', niceWork: 'Beau travail.',
  toReach: 'Pour atteindre 100 %', laterSub: 'La prochaine fois que vous serez sur place', howLooks: 'Voici à quoi ressemblera votre page :', seePage: 'Voir ma page', backSettings: 'Retour aux réglages de ma page',
  badgeEarn: 'Atteignez 100 % pour obtenir le badge Complète et vérifiée.', badgeEarned: '🎉 Vous avez obtenu le badge Complète et vérifiée.', badgePaused: 'Votre badge Complète et vérifiée est en pause. Confirmez vos heures pour le récupérer.',
  aPerson: 'environ {n} $ par personne', noJs: 'Activez JavaScript, ou envoyez-nous vos renseignements à',
  menuNote: 'Envoyé depuis la configuration simple. Merci de faire notre menu à partir de ces pages.', sheetNote: 'Envoyé depuis la configuration simple : notre {what}. Merci de l’ajouter à notre page.', sheetWebNote: 'Notre {what} est sur notre site Web : {url}',
  whatHappy: '5 à 7', whatSpecials: 'spéciaux de la semaine',
};

// ----- Split in two + fresh-eyes fixes (2026-11-09) -----
// Part 1 "the essentials" (8 questions, in order), then Part 2 "more about your place" (optional, any order).
Object.assign(en, {
  hiLead: 'Let’s get your page ready, one question at a time. About 10 minutes. You can stop any time and carry on later.',
  welcomeLead: 'Your answers so far are saved.',
  essBar: 'The essentials: done', moreProg: 'More about your place · {n} of {total} done', moreDone: 'Optional · {n} of {total} done',
  essQ: 'The essentials are done!', moreOpt: 'Add more about your place', moreOptSub: 'Optional: happy hour, specials, your story and more', doneNow: 'I’m done for now',
  moreQ: 'More about your place', moreLead: 'All optional. Tap any one, in any order. Each takes a minute or two.', backToMore: 'Back to the list',
  finishQ: 'Everything is done!', finishHome: 'Everything you can do from home is done', finishSoFar: 'Here’s your page so far',
  gotIt: 'Got it.', savedNo: 'Thanks for telling us.', youSaid: '✓ Saved. You said: {a}. You can change it here.',
  noLabels: { closures: 'nothing coming up', happy: 'no happy hour', specials: 'no weekly specials', music: 'no weekly events', book: 'walk-ins only', takeout: 'no takeout or delivery', groups: 'no big groups', instagram: 'not on Instagram', facebook: 'not on Facebook' },
  helpYes: 'Yes. When you see <strong>Saved ✓</strong>, we have it. Here’s what we have from you right now:', helpNone: 'Nothing yet. Start with the first question.',
  helpTail: 'Photos, your menu, your address, phone and description show on your page within a day. Everything else is on your page right away.',
  closuresLead: 'Tap the holidays you’re closed. Closing for longer? Add the dates below.', anotherDay: '+ Closed for a week or two (or other dates)', wholeMonths: '+ We close for whole months each year',
  monthsRow: 'Open {a} to {b} each year', monthsUse: 'Use these months', allYearBtn: 'We’re open all year',
  closeAddLead: 'For a seasonal break, renovations, a private event or a holiday that’s not on the list.', howLong: 'How long are you closed?', len1: '1 day', len7: '1 week', len14: '2 weeks', lenPick: 'Pick the last day', lastDay: 'Last day closed',
  uploadSub: 'A file or photos from your phone or computer', upLead: 'Pick the file your menu is in. A file or photos both work.', sendMenu: 'Send my menu',
  emailLead: 'Send a photo or a file of your menu. Put “{name}” in the subject.', upSub: 'A file or a photo from your phone', sheetLead: 'A file, a photo of a sign, a table card or a chalkboard all work. We’ll type it up for you.',
  dogLead: 'One short line is perfect.',
  whatsOnEx: '$6 pints and half-price appetizers', specialEx: 'Taco Tuesday, 3 tacos', priceEx: '$12', eventEx: 'Trivia night, free to play', eventTime: 'What time does it start? (optional)',
  storyCount: 'A bit more would be great (120 letters for full marks).', storyGood: 'Great length ✓',
  bookQ: 'Can people book a table?', bookYes: 'Yes', bookNo: 'No, walk-ins only', bookNoLink: 'Actually, we don’t take bookings', takeoutNoLink: 'Actually, we don’t do takeout', groupsNoLink: 'Actually, we can’t take big groups',
  groupsQ: 'Can you take groups of 10 or more?',
  igLead: 'Type your Instagram name, like @yourrestaurant.', fbQ: 'What’s your Facebook page called?', fbLead: 'Type the name of your page. If you have its link, you can paste that instead.', fbLabel: 'Facebook page name or link',
  socialSent: '✓ You told us the name. We’ll add the link within a day.', savedFbName: 'We’ll add your Facebook link within a day.', savedIgName: 'We’ll add your Instagram link within a day.',
  fbNote: 'Our Facebook page is called: “{name}”. Please find the link and add it to our page.', igNote: 'Our Instagram name is: “{name}”. Please find the link and add it to our page.',
});
en.st.no = 'no';
Object.assign(fr, {
  hiLead: 'Préparons votre page, une question à la fois. Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  welcomeLead: 'Vos réponses sont enregistrées.',
  essBar: 'L’essentiel : terminé', moreProg: 'Plus de détails · {n} sur {total}', moreDone: 'Facultatif · {n} sur {total}',
  essQ: 'L’essentiel est fait!', moreOpt: 'Ajouter plus de détails', moreOptSub: 'Facultatif : 5 à 7, spéciaux, votre histoire et plus', doneNow: 'J’ai terminé pour l’instant',
  moreQ: 'Plus de détails sur votre établissement', moreLead: 'Tout est facultatif. Touchez-en un, dans l’ordre que vous voulez. Chacun prend une minute ou deux.', backToMore: 'Retour à la liste',
  finishQ: 'Tout est fait!', finishHome: 'Tout ce que vous pouvez faire de chez vous est fait', finishSoFar: 'Voici votre page jusqu’ici',
  gotIt: 'C’est noté.', savedNo: 'Merci de nous l’avoir dit.', youSaid: '✓ Enregistré. Vous avez répondu : {a}. Vous pouvez le modifier ici.',
  noLabels: { closures: 'rien à venir', happy: 'pas de 5 à 7', specials: 'pas de spéciaux', music: 'pas d’événements', book: 'sans réservation', takeout: 'pas de commandes à emporter', groups: 'pas de grands groupes', instagram: 'pas sur Instagram', facebook: 'pas sur Facebook' },
  helpYes: 'Oui. Quand vous voyez <strong>Enregistré ✓</strong>, nous l’avons. Voici ce que nous avons reçu de vous en ce moment :', helpNone: 'Rien encore. Commencez par la première question.',
  helpTail: 'Les photos, votre menu, votre adresse, votre téléphone et votre description s’affichent d’ici un jour. Tout le reste est en ligne tout de suite.',
  closuresLead: 'Touchez les jours fériés où vous êtes fermé. Fermé plus longtemps? Ajoutez les dates ci-dessous.', anotherDay: '+ Fermé une semaine ou deux (ou d’autres dates)', wholeMonths: '+ Nous fermons des mois entiers chaque année',
  monthsRow: 'Ouvert de {a} à {b} chaque année', monthsUse: 'Utiliser ces mois', allYearBtn: 'Nous sommes ouverts toute l’année',
  closeAddLead: 'Pour une pause saisonnière, des rénovations, un événement privé ou un jour férié qui n’est pas sur la liste.', howLong: 'Combien de temps êtes-vous fermé?', len1: '1 jour', len7: '1 semaine', len14: '2 semaines', lenPick: 'Choisir le dernier jour', lastDay: 'Dernier jour de fermeture',
  uploadSub: 'Un fichier ou des photos de votre téléphone ou ordinateur', upLead: 'Choisissez le fichier de votre menu. Un fichier ou des photos, les deux fonctionnent.', sendMenu: 'Envoyer mon menu',
  emailLead: 'Envoyez une photo ou un fichier de votre menu. Indiquez « {name} » dans l’objet.', upSub: 'Un fichier ou une photo de votre téléphone', sheetLead: 'Un fichier, une photo d’affiche, de chevalet ou de tableau, tout fonctionne. Nous le retranscrirons pour vous.',
  dogLead: 'Une courte ligne, c’est parfait.',
  whatsOnEx: 'Pintes à 6 $ et entrées à moitié prix', specialEx: 'Mardi tacos, 3 tacos', priceEx: '12 $', eventEx: 'Soirée quiz, gratuit', eventTime: 'À quelle heure ça commence? (facultatif)',
  storyCount: 'Un peu plus, ce serait parfait (120 caractères pour une page complète).', storyGood: 'Belle longueur ✓',
  bookQ: 'Peut-on réserver une table?', bookYes: 'Oui', bookNo: 'Non, sans réservation', bookNoLink: 'En fait, nous ne prenons pas de réservations', takeoutNoLink: 'En fait, nous ne faisons pas de commandes à emporter', groupsNoLink: 'En fait, nous ne pouvons pas accueillir de grands groupes',
  groupsQ: 'Pouvez-vous accueillir des groupes de 10 personnes ou plus?',
  igLead: 'Écrivez votre nom Instagram, comme @votrerestaurant.', fbQ: 'Comment s’appelle votre page Facebook?', fbLead: 'Écrivez le nom de votre page. Si vous avez son lien, vous pouvez le coller.', fbLabel: 'Nom ou lien de la page Facebook',
  socialSent: '✓ Vous nous avez donné le nom. Nous ajouterons le lien d’ici un jour.', savedFbName: 'Nous ajouterons votre lien Facebook d’ici un jour.', savedIgName: 'Nous ajouterons votre lien Instagram d’ici un jour.',
  fbNote: 'Notre page Facebook s’appelle : « {name} ». Merci de trouver le lien et de l’ajouter à notre page.', igNote: 'Notre nom Instagram est : « {name} ». Merci de trouver le lien et de l’ajouter à notre page.',
});
fr.st.no = 'non';

// Fresh-eyes fixes (2026-11-10).
Object.assign(en, {
  hiLead: 'Let’s get your page ready, one question at a time. About 10 minutes. You can stop any time and carry on later.',
  nextPlain: 'Next', backToList: 'Back to the list', changeQ: 'Change something?', changeLead: 'Tap anything to change it.', welcomeLead: 'Your answers are saved. Tap any line to change it.',
  menuSentEmail: '✓ You said you’ll email your menu.',
  pctWill: 'Your page will be about {n}% complete', pctWillSub: 'once we add what you sent, usually within a day.', pctRightNow: 'It’s {n}% right now.',
  leftLater: '{n} left for later, whenever suits you.', leftLater1: '1 thing left for later, whenever suits you.', finishAlmost: 'Nearly there',
  exitQ: 'Save these first?', exitLead: 'You have answers on this screen that aren’t saved yet.', exitSave: 'Save and exit', exitDrop: 'Exit without saving', exitStay: 'Keep going',
  added: 'Added: {x}', holidaysH: 'Holidays', closuresLead: 'Closed for a while? Add the dates. Then tap the holidays you’re closed.',
  noneDiet: 'None of these', noneDietSub: 'No vegan, vegetarian or gluten-free options',
  savedSoon: 'It’ll show on your page soon.',
  upload: 'Upload my menu (a file or photos)', uploadSub: 'From your phone or computer',
  pickKind: 'Pick a kind', kindIs: 'Kind: {k}', fewMore: 'A few more', tapBigger: 'Tap a page to see it bigger.',
  helpTail: 'Photos, your menu and your description show on your page within a day. So does a new address or phone number, if you changed it. Everything else is on your page right away.',
});
en.noLabels = Object.assign({}, en.noLabels, { groups: 'no big groups' });
Object.assign(fr, {
  hiLead: 'Préparons votre page, une question à la fois. Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  nextPlain: 'Suivant', backToList: 'Retour à la liste', changeQ: 'Changer quelque chose?', changeLead: 'Touchez une ligne pour la modifier.', welcomeLead: 'Vos réponses sont enregistrées. Touchez une ligne pour la modifier.',
  menuSentEmail: '✓ Vous avez dit que vous enverrez votre menu par courriel.',
  pctWill: 'Votre fiche sera complète à environ {n} %', pctWillSub: 'dès que nous aurons ajouté ce que vous avez envoyé, habituellement d’ici un jour.', pctRightNow: 'Elle est à {n} % en ce moment.',
  leftLater: 'Il en reste {n} pour plus tard, quand vous voudrez.', leftLater1: 'Il en reste 1 pour plus tard, quand vous voudrez.', finishAlmost: 'Vous y êtes presque',
  exitQ: 'Enregistrer d’abord?', exitLead: 'Des réponses sur cet écran ne sont pas encore enregistrées.', exitSave: 'Enregistrer et quitter', exitDrop: 'Quitter sans enregistrer', exitStay: 'Continuer',
  added: 'Ajouté : {x}', holidaysH: 'Jours fériés', closuresLead: 'Fermé un certain temps? Ajoutez les dates. Touchez ensuite les jours fériés où vous êtes fermé.',
  noneDiet: 'Aucune de ces options', noneDietSub: 'Pas d’options véganes, végétariennes ou sans gluten',
  savedSoon: 'Cela s’affichera bientôt sur votre page.',
  upload: 'Téléverser mon menu (un fichier ou des photos)', uploadSub: 'De votre téléphone ou ordinateur',
  pickKind: 'Choisir un genre', kindIs: 'Genre : {k}', fewMore: 'Quelques autres', tapBigger: 'Touchez une page pour l’agrandir.',
  helpTail: 'Les photos, votre menu et votre description s’affichent d’ici un jour, tout comme une nouvelle adresse ou un nouveau numéro de téléphone si vous les avez modifiés. Tout le reste est en ligne tout de suite.',
});

// Fresh-eyes 3 (2026-11-10): typed answers always come back as typed; one number on the finish screens; tap-first answers.
Object.assign(en, {
  dealLong: 'Happy hour {n}: that’s a bit long. Please keep “What’s on special?” to {max} letters.', dealsMany: 'That’s more deals than fit on your page (6 at most). Please remove one.',
  textLong: 'Number {n} is a bit long. Please keep it to {max} letters.',
  soFarQ: 'Your answers so far', optional: 'Optional', sentTitle: 'Sent', storySentAs: 'What we’ll put on your page:',
  essReady: 'Your page is ready', essCount: '{n} of {total} essentials done.', essSkipped: 'Skipped for now. Tap one to do it:',
  pctAbout: 'About {n}% complete', pctAboutSub: 'once we add what you sent (usually within a day).', pctRaise: 'Add more about your place to raise it.', pctMoreOpt: 'Add more to help visitors (optional).',
  saveClosures1: 'Save these closures ({n} new)', saveClosuresN: 'Save these closures ({n} new)',
  menuSentQ: 'Your menu is sent ✓', menuNewer: 'Want to send a newer menu?',
  quickLead: 'Tap what fits:', quickOr: 'Or type it in your own words:',
  quick: { reservations: ['Call us', 'Book on our website', 'Book online', 'Walk-ins welcome too'], takeout: ['Call to order', 'Order at the counter', 'DoorDash', 'SkipTheDishes', 'Uber Eats'],
    dogs: ['Patio only', 'Inside and patio', 'Water bowls at the door'], groups: ['Call ahead for 10 or more', 'Private room available'] },
  // Brewery test 1 (2026-11-12): how the Dogs chips read on the page, as whole sentences ("Dogs: Patio only" read like a
  // form). The chips stay short on the setup screen; the page swaps them in (server.js visitInfoHtml).
  quickDogsFull: ['Dogs welcome on the patio only', 'Dogs welcome inside and on the patio'],
  savedCuisine: 'Your food types and kind of place are on your page now.', stSoon: 'on your page soon',
  helpSpend: 'Your average spend will show on your page soon.',
  tooSmall: 'This photo is too small to look sharp. Try the original from your camera roll.',
  savedLater: 'We’ll remind you next time. You can do it any time from your edit page.', backSettings: 'Back to my edit page',
  helpTail: 'Photos, your menu and your description show on your page within a day. So does a new address or phone number, if you changed it. Everything else is on your page right away.',
});
// Café test 2 (Whistler, 2026-11-15): the tile covers a hook and a water bowl outside too.
en.offers.dog_friendly = 'Dogs welcome (even just outside or on the patio)';
Object.assign(fr, {
  dealLong: '5 à 7 nº {n} : c’est un peu long. Gardez « Qu’est-ce qui est en spécial? » à {max} caractères.', dealsMany: 'C’est plus d’offres que votre page peut en afficher (6 au plus). Retirez-en une.',
  textLong: 'Le numéro {n} est un peu long. Gardez-le à {max} caractères.',
  soFarQ: 'Vos réponses jusqu’ici', optional: 'Facultatif', sentTitle: 'Envoyé', storySentAs: 'Ce que nous mettrons sur votre page :',
  essReady: 'Votre page est prête', essCount: '{n} éléments essentiels sur {total} sont faits.', essSkipped: 'Passés pour l’instant. Touchez-en un pour le faire :',
  pctAbout: 'Complète à environ {n}\u00a0%', pctAboutSub: 'dès que nous aurons ajouté ce que vous avez envoyé (habituellement d’ici un jour).', pctRaise: 'Ajoutez plus de détails pour l’augmenter.', pctMoreOpt: 'Ajoutez plus de détails pour aider les visiteurs (facultatif).',
  saveClosures1: 'Enregistrer ces fermetures ({n} nouvelle)', saveClosuresN: 'Enregistrer ces fermetures ({n} nouvelles)',
  menuSentQ: 'Votre menu est envoyé ✓', menuNewer: 'Voulez-vous envoyer un menu plus récent?',
  quickLead: 'Touchez ce qui convient :', quickOr: 'Ou écrivez-le dans vos mots :',
  quick: { reservations: ['Appelez-nous', 'Réservez sur notre site Web', 'Réservez en ligne', 'On accepte aussi les clients sans réservation'], takeout: ['Appelez pour commander', 'Commandez au comptoir', 'DoorDash', 'SkipTheDishes', 'Uber Eats'],
    dogs: ['Terrasse seulement', 'Intérieur et terrasse', 'Bols d’eau à l’entrée'], groups: ['Appelez à l’avance pour 10 ou plus', 'Salle privée disponible'] },
  quickDogsFull: ['Chiens bienvenus sur la terrasse seulement', 'Chiens bienvenus à l’intérieur et sur la terrasse'],
  savedCuisine: 'Vos types de cuisine et votre genre d’endroit sont sur votre page maintenant.', stSoon: 'bientôt sur votre page',
  helpSpend: 'Votre dépense moyenne s’affichera bientôt sur votre page.',
  tooSmall: 'Cette photo est trop petite pour être nette. Essayez l’originale de votre pellicule.',
  savedLater: 'Nous vous le rappellerons la prochaine fois. Vous pouvez le faire à tout moment depuis votre page de modification.', backSettings: 'Retour à ma page de modification',
  helpTail: 'Les photos, votre menu et votre description s’affichent d’ici un jour, tout comme une nouvelle adresse ou un nouveau numéro de téléphone si vous les avez modifiés. Tout le reste est en ligne tout de suite.',
});
fr.offers.dog_friendly = 'Chiens bienvenus (même juste dehors ou sur la terrasse)';

// Pubs (Dayton, 2026-11-10; mockup drafts/pub-portal-2026-11-10/pub-setup.html): pub examples and the pub-only screens,
// laid over the words above for a pub's setup (server.js renderOwnerSetupPage). Restaurants never see these.
en.pub = {
  hiLead: 'Let’s get your pub’s page ready, one question at a time. About 10 minutes. You can stop any time and carry on later.',
  cuisineLead: 'We picked Pub Fare. Add up to 2 more, or change it.', cuisineLeadEmpty: 'Pick up to 3. Serving food now? Pick what you serve.', noFood: 'We don’t serve food',
  placeQ: 'What kind of pub is it?', placeLead: 'Pick the one that fits best.',
  groupsLead: 'Birthdays, work parties, team nights.', knownEx: 'Wing night and the hockey on the big screen', igLead: 'Type your Instagram name, like @yourpub.',
  kitchenQ: 'Does your kitchen close before the bar?', kitchenLead: 'Lots of pubs stop serving food before last call. Visitors want to know before they come in hungry.',
  kitchenEarlier: 'Yes, the kitchen closes earlier', kitchenSame: 'No, food until we close', kitchenNone: 'We don’t serve food',
  kitchenTimeQ: 'When does the kitchen close?', kitchenTimeLead: 'The same time every night is fine. If it changes on weekends, add a note.',
  kitchenAt: 'Kitchen closes at', kitchenNoteLabel: 'Different on some nights? (optional)', kitchenNoteEx: 'Fri and Sat, food until 11 PM', saveMyHours: 'Save my hours',
  kitchenSaid: { same: 'You said: food until you close.', earlier: 'You said: the kitchen closes at {t}.', none: 'You said: you don’t serve food.' },
  sportsQ: 'Which sports do you show?', sportsLead: 'Tap all that apply. Fans search for “where to watch the game”.', tvsQ: 'How many TVs?',
  sportsEx: 'Big games with sound? Say so in “Weekly events” later.', sportsNeed: 'Please tap at least one sport, or go back and untick Sports on TV.',
  minorsQ: 'Who’s welcome?', minorsLead: 'Families often check this before they come. Tell us your own rule.',
  minorsOpts: { adults: 'Adults only (19+)', minors_until: 'Minors welcome with an adult, until a set time', all_ages: 'All ages welcome' },
  minorsUntil: 'Minors welcome until', minorsNoteLabel: 'Anything else? (optional)', minorsNoteEx: 'Kids welcome in the dining room until 9 PM; patio is 19+.',
  minorsNeed: 'Please tap one of the three, so families know before they come.', saveThese: 'Save these', nextPlain: 'Next',
  noLabels: { cuisine: 'no food' },
  quick: Object.assign({}, en.quick, { groups: ['Call ahead for 10 or more', 'Private room available', 'Book the patio'] }),
};
fr.pub = {
  hiLead: 'Préparons la page de votre pub, une question à la fois. Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  cuisineLead: 'Nous avons choisi Cuisine de pub. Ajoutez-en jusqu’à 2 autres, ou changez-la.', cuisineLeadEmpty: 'Choisissez-en jusqu’à 3. Vous servez à manger maintenant? Choisissez ce que vous servez.', noFood: 'Nous ne servons pas de nourriture',
  placeQ: 'Quel genre de pub est-ce?', placeLead: 'Choisissez celui qui convient le mieux.',
  groupsLead: 'Anniversaires, fêtes de bureau, soirées d’équipe.', knownEx: 'La soirée ailes de poulet et le hockey sur grand écran', igLead: 'Écrivez votre nom Instagram, comme @votrepub.',
  kitchenQ: 'Votre cuisine ferme-t-elle avant le bar?', kitchenLead: 'Bien des pubs cessent de servir à manger avant le dernier service. Les visiteurs veulent le savoir avant d’arriver affamés.',
  kitchenEarlier: 'Oui, la cuisine ferme plus tôt', kitchenSame: 'Non, on sert à manger jusqu’à la fermeture', kitchenNone: 'Nous ne servons pas de nourriture',
  kitchenTimeQ: 'À quelle heure la cuisine ferme-t-elle?', kitchenTimeLead: 'La même heure tous les soirs, c’est parfait. Si elle change la fin de semaine, ajoutez une note.',
  kitchenAt: 'La cuisine ferme à', kitchenNoteLabel: 'Différent certains soirs? (facultatif)', kitchenNoteEx: 'Ven. et sam., nourriture jusqu’à 23 h', saveMyHours: 'Enregistrer mes heures',
  kitchenSaid: { same: 'Vous avez dit : nourriture jusqu’à la fermeture.', earlier: 'Vous avez dit : la cuisine ferme à {t}.', none: 'Vous avez dit : vous ne servez pas de nourriture.' },
  sportsQ: 'Quels sports diffusez-vous?', sportsLead: 'Touchez tout ce qui s’applique. Les amateurs cherchent « où regarder le match ».', tvsQ: 'Combien de téléviseurs?',
  sportsEx: 'De grands matchs avec le son? Dites-le plus tard dans « Événements de la semaine ».', sportsNeed: 'Touchez au moins un sport, ou revenez en arrière et décochez Sports à la télé.',
  minorsQ: 'Qui est le bienvenu?', minorsLead: 'Les familles vérifient souvent avant de venir. Dites-nous votre propre règle.',
  minorsOpts: { adults: 'Adultes seulement (19 ans et plus)', minors_until: 'Mineurs bienvenus avec un adulte, jusqu’à une heure donnée', all_ages: 'Tous les âges sont bienvenus' },
  minorsUntil: 'Mineurs bienvenus jusqu’à', minorsNoteLabel: 'Autre chose? (facultatif)', minorsNoteEx: 'Enfants bienvenus dans la salle à manger jusqu’à 21 h; terrasse 19 ans et plus.',
  minorsNeed: 'Touchez l’une des trois réponses, pour que les familles le sachent avant de venir.', saveThese: 'Enregistrer', nextPlain: 'Suivant',
  noLabels: { cuisine: 'pas de nourriture' },
  quick: Object.assign({}, fr.quick, { groups: ['Appelez à l’avance pour 10 ou plus', 'Salle privée disponible', 'Réservez la terrasse'] }),
};

// Pub fresh-eyes fixes (2026-11-10): a warmer greeting, an honest time, the kind of place in the front-door step, plain
// words instead of "Roam Now map", and only two ways of saying "when" (Saved ✓ / Sent ✓).
Object.assign(en, {
  hi: 'Hi, welcome to your page for {name} 👋',
  hiLead: 'Let’s get your page ready, one question at a time. About 10 minutes. You can stop any time and carry on later.',
  doorLead: 'So visitors can walk right to your door. It takes one photo, taken outside your {type}.',
  doorHere: 'Are you at your {type} right now?',
  helpYes: 'Yes. When you see <strong>Saved ✓</strong> or <strong>Sent ✓</strong>, we have it. Here’s what we have from you right now:',
  mapFail: 'We couldn’t load the map. Send it with your address and we’ll place the pin for you.', mapFailSend: 'Send with my address', mapFailQ: 'Send your front door photo',
  sameEvery: 'Same every day', sameAsMon: 'Same as Monday', openOn: 'Open ✓', closedOff: 'Closed',
  allDay: 'All day (open to close)', everyYear: 'This year and next', everyYearSub: 'Ticked: we also mark you closed on that day next year.',
  moreKinds: 'More kinds', andMore: 'and more',
});
en.pub.hiLead = 'Let’s get your pub’s page ready, one question at a time. About 10 minutes. You can stop any time and carry on later.';
Object.assign(fr, {
  hi: 'Bonjour, bienvenue sur votre page pour {name} 👋',
  hiLead: 'Préparons votre page, une question à la fois. Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  doorLead: 'Pour que les visiteurs marchent jusqu’à votre porte. Il suffit d’une photo, prise devant votre {type}.',
  doorHere: 'Êtes-vous à votre {type} en ce moment?',
  helpYes: 'Oui. Quand vous voyez <strong>Enregistré ✓</strong> ou <strong>Envoyé ✓</strong>, nous l’avons. Voici ce que nous avons reçu de vous en ce moment :',
  mapFail: 'Nous n’avons pas pu charger la carte. Envoyez-la avec votre adresse et nous placerons l’épingle pour vous.', mapFailSend: 'Envoyer avec mon adresse', mapFailQ: 'Envoyez la photo de votre devanture',
  sameEvery: 'Pareil tous les jours', sameAsMon: 'Comme lundi', openOn: 'Ouvert ✓', closedOff: 'Fermé',
  allDay: 'Toute la journée (de l’ouverture à la fermeture)', everyYear: 'cette année et l’an prochain', everyYearSub: 'Si coché, nous l’indiquons aussi l’an prochain.',
  moreKinds: 'Autres genres', andMore: 'et plus',
});
fr.pub.hiLead = 'Préparons la page de votre pub, une question à la fois. Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.';

// Second first-time pub test (2026-11-10). Shared with restaurants (same setup), except the pub-only lines.
Object.assign(en, {
  midnightNote: '= midnight', earlyNote: '{t} (early {day} morning)',
  sameEvery: 'Copy Monday to every day',
  tooSmall: 'This one would look blurry. Pick a different one.',
  reviewLeadKeep: 'Tap ✕ to remove one. Your main photo stays the same unless you pick a new one.',
  curMain: 'Your main photo now', keepMain: 'Keep my current main photo',
  everyDay: 'Every day', monFri: 'Mon–Fri',
  badgeReach: 'Reach 100% to earn it', badgeSoon: 'Yours once we’ve checked what you sent',
  spendGuess: 'We guessed ${n} from what we found online.',
  sentMeans: 'Sent means we check it first, usually within a day.',
});
Object.assign(fr, {
  midnightNote: '= minuit', earlyNote: '{t} (tôt {day} matin)',
  sameEvery: 'Copier lundi à tous les jours',
  tooSmall: 'Celle-ci serait floue. Choisissez-en une autre.',
  reviewLeadKeep: 'Touchez ✕ pour en retirer une. Votre photo principale reste la même, sauf si vous en choisissez une nouvelle.',
  curMain: 'Votre photo principale actuelle', keepMain: 'Garder ma photo principale actuelle',
  everyDay: 'Tous les jours', monFri: 'Lun–ven',
  badgeReach: 'Atteignez 100 % pour l’obtenir', badgeSoon: 'À vous dès que nous aurons vérifié ce que vous avez envoyé',
  spendGuess: 'Nous avons estimé {n} $ d’après ce que nous avons trouvé en ligne.',
  sentMeans: 'Envoyé veut dire que nous vérifions d’abord, habituellement en moins d’un jour.',
});
en.pub.sportsEx = 'Do you turn the sound on for big games? You can add that later under “Weekly events”.';
fr.pub.sportsEx = 'Vous mettez le son pour les grands matchs? Vous pourrez l’ajouter plus tard dans « Événements de la semaine ».';

// Third first-time pub test (2026-11-10; drafts/fresh-eyes-pub3-2026-11-10/REPORT.md). Shared with restaurants except the
// pub-only lines.
Object.assign(en, {
  clearField: 'Clear this box',
  lateHint: 'Open after midnight? Tap Midnight, 1 AM or 2 AM under that day. Friday until 1 AM means 1 AM early Saturday morning.',
  lateLbl: 'Closes later?', lateQ: '{day}: closes at midnight or later',
  // Winery test 4 (2026-11-12): "done" only when every essential is; with one or more left, "Nearly done".
  essReady: 'The essentials are done', essNearly: 'Nearly done', essBarNearly: 'The essentials: nearly done', finishBar: 'Your answers are saved',
  sentMeans: 'Sent means we check it first. It’ll show on your page within a day.',
  fbWhy: 'We find your Facebook link for you, so it shows within a day. Instagram goes on your page right away.',
  savedFbName: 'We find your Facebook link for you, so it shows within a day.',
  doorNextTime: 'Do this next time you’re at your {type}',
  spendAsk: 'About ${n} a person?', spendAskSub: 'That’s what we found online, for one main and a soft drink before tax and tip.', spendAskYes: 'Yes, about ${n}', spendAskNo: 'No, change it',
  saveKitchen: 'Save kitchen time',
  helpTail: 'Photos, your menu and your description show on your page within a day. So does a new address or website, if you changed it. A new phone number and everything else is on your page right away.',
});
Object.assign(fr, {
  clearField: 'Effacer ce champ',
  lateHint: 'Ouvert après minuit? Touchez minuit, 1 h ou 2 h sous cette journée. Vendredi jusqu’à 1 h veut dire 1 h tôt samedi matin.',
  lateLbl: 'Ferme plus tard?', lateQ: '{day} : ferme à minuit ou plus tard',
  essReady: 'L’essentiel est fait', essNearly: 'Presque terminé', essBarNearly: 'L’essentiel : presque terminé', finishBar: 'Vos réponses sont enregistrées',
  sentMeans: 'Envoyé veut dire que nous vérifions d’abord. Cela s’affichera sur votre page d’ici un jour.',
  fbWhy: 'Nous trouvons le lien de votre page Facebook pour vous, il s’affiche donc d’ici un jour. Instagram s’affiche sur votre page tout de suite.',
  savedFbName: 'Nous trouvons le lien de votre page Facebook pour vous, il s’affiche donc d’ici un jour.',
  doorNextTime: 'À faire la prochaine fois que vous serez à votre {type}',
  spendAsk: 'Environ {n} $ par personne?', spendAskSub: 'C’est ce que nous avons trouvé en ligne, pour un plat principal et une boisson sans alcool, avant taxes et pourboire.', spendAskYes: 'Oui, environ {n} $', spendAskNo: 'Non, le changer',
  saveKitchen: 'Enregistrer l’heure de la cuisine',
  helpTail: 'Les photos, votre menu et votre description s’affichent d’ici un jour, tout comme une nouvelle adresse ou un nouveau site Web si vous les avez modifiés. Un nouveau numéro de téléphone et tout le reste sont en ligne tout de suite.',
});
Object.assign(en.pub, { saveKitchen: 'Save kitchen time', saveMyHours: 'Save kitchen time',
  sportsEx: 'Tip: if you turn the sound on for big games, you can add that later under “Weekly events”.' });
Object.assign(fr.pub, { saveKitchen: 'Enregistrer l’heure de la cuisine', saveMyHours: 'Enregistrer l’heure de la cuisine',
  sportsEx: 'Astuce : si vous mettez le son pour les grands matchs, vous pourrez l’ajouter plus tard dans « Événements de la semaine ».' });

// Step 1 with a new phone AND a new address or website (2026-11-10): the phone is live already, the rest is checked first.
Object.assign(en, {
  phoneLiveNow: 'Your new phone number is on your page now.',
  phoneRestSite: 'Your website will show within a day, after we check it.',
  phoneRestAddr: 'Your new address will show within a day, after we check it.',
  phoneRestBoth: 'Your new address and website will show within a day, after we check them.',
});
Object.assign(fr, {
  phoneLiveNow: 'Votre nouveau numéro de téléphone est déjà sur votre page.',
  phoneRestSite: 'Votre site web s’affichera en moins d’un jour, après vérification.',
  phoneRestAddr: 'Votre nouvelle adresse s’affichera en moins d’un jour, après vérification.',
  phoneRestBoth: 'Votre nouvelle adresse et votre site web s’afficheront en moins d’un jour, après vérification.',
});

// Fourth first-time pub test (2026-11-10; drafts/fresh-eyes-pub4-2026-11-10/REPORT.md). Shared with restaurants.
Object.assign(en, {
  // Hours: a short list of the 7 days with a Change button each; only the days tapped open up.
  hoursEditLead: 'Tap Change beside any day that’s different. The other days stay as they are.',
  hoursChange: 'Change', hoursChangeDay: 'Change {day}', hoursDoneDay: 'Done ✓', copyTo: 'Copy these hours to:', copyAll: 'Every day', copyWeek: 'Mon–Fri', copyTueSat: 'Tue–Sat',
  // Menu photos: "Add another page" comes first.
  camLeadSome: 'Got another page? Add it first. When every page is here, tap Send. Tap ✕ to retake one.',
  // No dogs: its own answer on "What you offer".
  noDogs: 'No dogs allowed', noDogsSub: 'Not inside or on the patio', noDogsSubInside: 'Not inside or outside',
  // "About $24 a person?": Not sure? Skip.
  spendSkip: 'Not sure? Skip',
  fbWhy: 'We find your Facebook link for you, so it shows within a day.',
  kitchenNeed: 'Please pick the time your kitchen closes.',
});
Object.assign(fr, {
  hoursEditLead: 'Touchez Modifier à côté d’une journée différente. Les autres journées restent telles quelles.',
  hoursChange: 'Modifier', hoursChangeDay: 'Modifier {day}', hoursDoneDay: 'Terminé ✓', copyTo: 'Copier ces heures à :', copyAll: 'Tous les jours', copyWeek: 'Lun–ven', copyTueSat: 'Mar–sam',
  camLeadSome: 'Une autre page? Ajoutez-la d’abord. Quand toutes les pages sont là, touchez Envoyer. Touchez ✕ pour en reprendre une.',
  noDogs: 'Chiens non admis', noDogsSub: 'Ni à l’intérieur ni sur la terrasse', noDogsSubInside: 'Ni à l’intérieur ni à l’extérieur',
  spendSkip: 'Je ne sais pas, passer',
  fbWhy: 'Nous trouvons le lien de votre page Facebook pour vous, il s’affiche donc d’ici un jour.',
  kitchenNeed: 'Choisissez l’heure à laquelle votre cuisine ferme.',
});

// Fifth first-time pub test (2026-11-10; drafts/fresh-eyes-pub5-2026-11-10/REPORT.md). Shared with restaurants.
Object.assign(en.holidays, { victoria: 'Victoria Day', canada: 'Canada Day', bcDay: 'BC Day', labour: 'Labour Day', truth: 'Truth and Reconciliation Day', thanks: 'Thanksgiving', remembrance: 'Remembrance Day' });
Object.assign(fr.holidays, { victoria: 'Fête de Victoria', canada: 'Fête du Canada', bcDay: 'Jour de la Colombie-Britannique', labour: 'Fête du Travail', truth: 'Journée de la vérité et de la réconciliation', thanks: 'Action de grâce', remembrance: 'Jour du Souvenir' });
Object.assign(en, {
  // Hours: copying never reopens a closed day.
  copyOpen: 'Every open day', copyClosedNote: 'Days marked Closed stay closed.', copySkipped: '{days} stayed closed (marked Closed). Tap Open this day there to open it with these hours.',
  // Closures: the next few holidays, then the rest.
  holAll: 'Show all holidays ({n})', holFewer: 'Show fewer holidays',
  // Menu on Facebook or Instagram; no website filled in when there is none.
  menuSocial: 'My menu is on Facebook or Instagram', menuSocialQ: 'Where is your menu?', menuSocialLead: 'Paste the link to your Facebook or Instagram page or post with the menu. Or type the page name and we’ll find it.',
  menuSocialLabel: 'Link or page name', menuSocialEx: 'facebook.com/yourpub or @yourpub', menuSocialEmpty: 'Please paste the link, or type the name of your page.',
  menuSocialNote: 'Our menu is on our Facebook or Instagram page: “{name}”. Please find it and add it as our menu link.', savedMenuSocialName: 'We’ll find your menu on that page. It’ll show on your page within a day.',
  webQEmpty: 'Where is your menu online?', webLeadEmpty: 'Type the address of the page your menu is on.',
  // "What you offer": ticks from research; a description that still mentions sports.
  researchLine: 'We ticked these from what we found online. Untick anything that’s wrong.',
  storySportsQ: 'Your description still mentions sports', storySportsLead: 'It says “{bit}”. You can change that in your description.', storySportsBtn: 'Fix my description',
  storySportsHint: 'You said you don’t show sports, but your description says “{bit}”. Change or remove that part, then save. We check it first.',
});
Object.assign(fr, {
  copyOpen: 'Chaque jour ouvert', copyClosedNote: 'Les journées marquées Fermé restent fermées.', copySkipped: '{days} : resté fermé (marqué Fermé). Touchez Ouvrir ce jour pour l’ouvrir avec ces heures.',
  holAll: 'Voir tous les jours fériés ({n})', holFewer: 'Voir moins de jours fériés',
  menuSocial: 'Mon menu est sur Facebook ou Instagram', menuSocialQ: 'Où est votre menu?', menuSocialLead: 'Collez le lien de votre page ou publication Facebook ou Instagram avec le menu. Ou tapez le nom de la page et nous le trouverons.',
  menuSocialLabel: 'Lien ou nom de la page', menuSocialEx: 'facebook.com/votrepub ou @votrepub', menuSocialEmpty: 'Collez le lien ou tapez le nom de votre page.',
  menuSocialNote: 'Notre menu est sur notre page Facebook ou Instagram : « {name} ». Merci de le trouver et de l’ajouter comme lien de notre menu.', savedMenuSocialName: 'Nous trouverons votre menu sur cette page. Il s’affichera sur votre page d’ici un jour.',
  webQEmpty: 'Où est votre menu en ligne?', webLeadEmpty: 'Tapez l’adresse de la page où se trouve votre menu.',
  researchLine: 'Nous avons coché ceux-ci d’après ce que nous avons trouvé en ligne. Décochez tout ce qui est faux.',
  storySportsQ: 'Votre description parle encore de sports', storySportsLead: 'Elle dit « {bit} ». Vous pouvez changer cela dans votre description.', storySportsBtn: 'Corriger ma description',
  storySportsHint: 'Vous avez indiqué ne pas diffuser de sports, mais votre description dit « {bit} ». Modifiez ou retirez ce passage, puis enregistrez. Nous la vérifions d’abord.',
});

// Sixth first-time pub test (2026-11-10; drafts/fresh-eyes-pub6-2026-11-10/REPORT.md). Shared with restaurants.
Object.assign(en, {
  // Hours: one question after the usual week; the other season has its own day-by-day list.
  hoursNext: 'Next',
  allYearQ: 'Are these your hours all year?', allYearLead: 'If they change for part of the year, tap the season that’s different.',
  allYearYes: 'Yes, all year', allYearSummer: 'No, different in summer', allYearSummerSub: 'You add the summer hours next', allYearWinter: 'No, different in winter', allYearWinterSub: 'You add the winter hours next',
  seasonNow: 'Your page has different {kind} hours now, {a} to {b}.', seasonWord: { summer: 'summer', winter: 'winter' },
  seasonEditQ: { summer: 'Your summer hours', winter: 'Your winter hours' },
  seasonEditLead: 'Tap the months, then Change beside any day that’s different. Any day can be open, even one that’s closed the rest of the year.',
  seasonDaysH: 'Hours in those months', seasonNeedOpenDay: 'Please set at least one day you’re open in those months.',
  winterNeedMonths: 'Please tap the months when your hours are different.',
  // Weekly events: "Something else" empties the box.
  otherPh: 'Type the name, e.g. Meat draw', otherNeed: 'Please type the name of your event.',
  // What you offer (pubs): an explicit "no sports".
  noSports: 'No sports / no TVs', noSportsSub: 'We don’t show sports on TV',
  // Photos: where the photo on the page now came from.
  curMainGoogle: 'The photo we have now (from Google Maps)', curMainOther: 'The photo we have now', keepMainOther: 'Keep this photo for now',
  reviewLeadKeepOther: 'Tap ✕ to remove one. The photo we have now stays at the top unless you pick one of yours as the main photo.',
  // Instagram and Facebook: "Not sure" is an answer too.
  socialUnsure: 'Not sure / someone else runs it', socialUnsureSub: 'That’s fine. We won’t ask again.', savedUnsure: 'No problem. We won’t ask again. You can add it any time from your edit page.',
  // "I'm done for now" is the end.
  doneNowTitle: 'Nice work!', doneNowLead: 'Your answers are saved. That’s all for now.', addLater: 'Want to add more later?', addLaterLead: 'All optional. Each one raises your number a little.',
});
en.st = Object.assign({}, en.st, { unsure: 'not sure (that’s fine)' });
// The old one-time seasonal box is gone (its hint assumed the current hours were the summer ones).
delete en.winterQ; delete en.winterHint; delete en.hoursThen;
Object.assign(fr, {
  hoursNext: 'Suivant',
  allYearQ: 'Ces heures sont-elles les mêmes toute l’année?', allYearLead: 'Si elles changent une partie de l’année, touchez la saison qui est différente.',
  allYearYes: 'Oui, toute l’année', allYearSummer: 'Non, elles changent en été', allYearSummerSub: 'Vous ajoutez les heures d’été ensuite', allYearWinter: 'Non, elles changent en hiver', allYearWinterSub: 'Vous ajoutez les heures d’hiver ensuite',
  seasonNow: 'Votre page a des heures d’{kind} différentes en ce moment, de {a} à {b}.', seasonWord: { summer: 'été', winter: 'hiver' },
  seasonEditQ: { summer: 'Vos heures d’été', winter: 'Vos heures d’hiver' },
  seasonEditLead: 'Touchez les mois, puis Modifier à côté d’une journée différente. Toute journée peut être ouverte, même une qui est fermée le reste de l’année.',
  seasonDaysH: 'Heures pendant ces mois', seasonNeedOpenDay: 'Indiquez au moins un jour d’ouverture pendant ces mois.',
  winterNeedMonths: 'Touchez les mois où vos heures sont différentes.',
  otherPh: 'Écrivez le nom, p. ex. Tirage de viande', otherNeed: 'Écrivez le nom de votre événement.',
  noSports: 'Pas de sports / pas de télé', noSportsSub: 'Nous ne diffusons pas de sports à la télé',
  curMainGoogle: 'La photo que nous avons maintenant (de Google Maps)', curMainOther: 'La photo que nous avons maintenant', keepMainOther: 'Garder cette photo pour l’instant',
  reviewLeadKeepOther: 'Touchez ✕ pour en retirer une. La photo que nous avons maintenant reste en haut, sauf si vous choisissez une des vôtres comme photo principale.',
  socialUnsure: 'Je ne sais pas / quelqu’un d’autre s’en occupe', socialUnsureSub: 'Aucun problème. Nous ne le redemanderons pas.', savedUnsure: 'Aucun problème. Nous ne le redemanderons pas. Vous pouvez l’ajouter à tout moment depuis votre page de modification.',
  doneNowTitle: 'Beau travail!', doneNowLead: 'Vos réponses sont enregistrées. C’est tout pour l’instant.', addLater: 'Ajouter plus de détails plus tard?', addLaterLead: 'Tout est facultatif. Chacun augmente un peu votre pourcentage.',
});
fr.st = Object.assign({}, fr.st, { unsure: 'pas certain (c’est correct)' });
delete fr.winterQ; delete fr.winterHint; delete fr.hoursThen;

// Pub test 7 (2026-11-10): seasons for happy hour, specials and events (and exact season dates), one-tap Closed, months
// closed, the seasonal kitchen time, the story box, the menu link and the new main photo.
Object.assign(en, {
  seasonQ2: 'When does it run?', seasonAll: 'All year', seasonSome: 'Only some months', seasonHint: 'Tap the months it runs.',
  seasonExactLink: 'Starts or ends mid-month? Pick the exact dates', seasonExactMonths: 'Use whole months instead', seasonFrom: 'Starts on', seasonTo: 'Ends on',
  seasonNeedMonths: 'Please tap the months it runs, or tap “All year”.', seasonNeedDates: 'Please pick the first and last day, or use whole months.',
  happySeasonH: 'Is your happy hour all year?',
  closedWarn: 'Heads up: you’re closed on {days}{when}. It won’t show as on that day.', oftenNow: 'How often: {x}. It stays when you save.', stMusicOften: 'on your page · how often within a day', kitchenLate: 'Heads up: that’s later than your closing time on {days}. Check the time.', oftenWaiting: 'How often: {x}. We’re checking it (usually within a day); it stays when you save.', happyOutside: 'Heads up: these times are outside your hours on {days}. Check the start and end.', closedWarnHappy: 'Heads up: you’re closed on {days}{when}. Your page will say happy hour is on when you’re open.', closedWarnSeason: ' (in your {kind} hours)', closedWarnUsual: ' (in your usual hours)',
  seasonExactLead: 'Or pick the exact first and last day:',
  monthsClosedQ: 'Which months are you closed?', monthsClosedLead: 'Tap each month you’re closed. Your page says “Closed for the season” then, and when you reopen.',
  monthsClosedNeed: 'Please tap the months you’re closed.', monthsClosedInRow: 'Please pick closed months in a row, like November to March.', monthsAllClosed: 'That’s every month. Please leave the months you’re open untapped.',
  monthsClosedRow: 'Closed {a} to {b} each year', monthsClosedOne: 'Closed in {a} each year',
  closeDay: 'Closed', closeDayAria: 'Mark {day} closed', openDayAria: 'Open {day} again',
  kitchenSeasonQ: 'In your {range} hours, when does the kitchen close?', kitchenSeasonSame: 'Same time as the rest of the year', kitchenSeasonClose: 'Food until we close',
  kitchenSeasonAt: 'Kitchen closes at', kitchenSeasonNeed: 'Please pick the time, or tap “Same time as the rest of the year”.',
  storyPendingHint: 'You sent a new story. We check it within a day.',
  storyEditHint: 'This is what your page says now. Change any words right in the box, or tap ✕ to clear it and start fresh.', storyEnglishHint: '', storyClear: 'Clear the text',
  useSite: 'Use {site}', useSiteSub: 'Your website',
  curMainPending: 'Your main photo (we’re adding it within a day)', keepMainPending: 'Keep it as my main photo',
  hoursDoneDayAria: 'Done with {day}',
});
Object.assign(fr, {
  seasonQ2: 'Quand est-ce offert?', seasonAll: 'Toute l’année', seasonSome: 'Seulement certains mois', seasonHint: 'Touchez les mois où c’est offert.',
  seasonExactLink: 'Ça commence ou finit en milieu de mois? Choisissez les dates exactes', seasonExactMonths: 'Utiliser des mois entiers', seasonFrom: 'Commence le', seasonTo: 'Finit le',
  seasonNeedMonths: 'Touchez les mois où c’est offert, ou touchez « Toute l’année ».', seasonNeedDates: 'Choisissez le premier et le dernier jour, ou utilisez des mois entiers.',
  happySeasonH: 'Votre 5 à 7 est-il offert toute l’année?',
  closedWarn: 'Attention : vous êtes fermé le {days}{when}. Ce ne sera pas affiché comme offert ce jour-là.', oftenNow: 'Fréquence : {x}. Elle reste quand vous enregistrez.', stMusicOften: 'sur votre page · fréquence d’ici un jour', kitchenLate: 'Attention : c’est plus tard que votre heure de fermeture le {days}. Vérifiez l’heure.', oftenWaiting: 'Fréquence : {x}. Nous la vérifions (habituellement d’ici un jour)\u202f; elle reste quand vous enregistrez.', happyOutside: 'Attention : ces heures sont en dehors de vos heures d’ouverture le {days}. Vérifiez le début et la fin.', closedWarnHappy: 'Attention : vous êtes fermé le {days}{when}. Votre page dira que le 5 à 7 a lieu les jours d’ouverture.', closedWarnSeason: ' (selon vos heures d’{kind})', closedWarnUsual: ' (selon vos heures habituelles)',
  seasonExactLead: 'Ou choisissez le premier et le dernier jour exacts :',
  monthsClosedQ: 'Quels mois êtes-vous fermé?', monthsClosedLead: 'Touchez chaque mois où vous êtes fermé. Votre page indique alors « Fermé pour la saison » et la date de réouverture.',
  monthsClosedNeed: 'Touchez les mois où vous êtes fermé.', monthsClosedInRow: 'Choisissez des mois de fermeture qui se suivent, comme de novembre à mars.', monthsAllClosed: 'Ce sont tous les mois. Ne touchez pas les mois où vous êtes ouvert.',
  monthsClosedRow: 'Fermé de {a} à {b} chaque année', monthsClosedOne: 'Fermé en {a} chaque année',
  closeDay: 'Fermé', closeDayAria: 'Indiquer {day} fermé', openDayAria: 'Rouvrir {day}',
  kitchenSeasonQ: 'Pendant vos heures du {a} au {b}, à quelle heure la cuisine ferme-t-elle\u202f?', kitchenSeasonSame: 'Même heure que le reste de l’année', kitchenSeasonClose: 'Nourriture jusqu’à la fermeture',
  kitchenSeasonAt: 'La cuisine ferme à', kitchenSeasonNeed: 'Choisissez l’heure, ou touchez « Même heure que le reste de l’année ».',
  storyPendingHint: 'Vous avez envoyé une nouvelle histoire. Nous la vérifions d’ici un jour.',
  lineEnglishHint: 'Ce texte est en anglais, tel qu’il paraît maintenant sur votre page. Gardez-le, changez les mots ou touchez une réponse rapide.', storyEditHint: 'Voici ce que dit votre page maintenant. Modifiez les mots directement dans la boîte, ou touchez ✕ pour l’effacer et recommencer.',
  // Brewery test 3 (2026-11-13): the text on the page now is in English (research); said so, kept, never translated.
  storyEnglishHint: 'Ce texte est en anglais, tel qu’il paraît maintenant sur votre page. Gardez-le tel quel, ou écrivez votre texte en français\u00a0: il s’ajoute au texte anglais, qui reste pour les visiteurs anglophones.', storyClear: 'Effacer le texte',
  useSite: 'Utiliser {site}', useSiteSub: 'Votre site Web',
  curMainPending: 'Votre photo principale (nous l’ajoutons d’ici un jour)', keepMainPending: 'La garder comme photo principale',
  hoursDoneDayAria: 'Terminé pour {day}',
});

// Pub test 8 (2026-11-10): "Free. No cost, ever.", a safer "Mark closed" with Undo, full day names, "Open after midnight?",
// service dogs, a clearer photo tick box and optional times for a special.
Object.assign(en, {
  freeLine: 'Free. No cost, ever.',
  closeDayBtn: 'Mark closed', openDayBtn: 'Open this day', dayClosedNow: '{day} closed', undo: 'Undo', reopenDay: 'Reopen',
  lateLbl: 'Open after midnight?', lateQ: '{day}: open after midnight?',
  serviceDogsSub: 'Your page will say “No dogs (service dogs welcome)”',
  rightsStep: 'Tick this, then send',
  specialTimeQ: 'What time? (optional)', specialTimeEx: '10 AM to 1 PM for Sunday brunch. Leave it empty if it’s on all day.', specialTimeSame: 'The start and end times are the same. Please check them, or clear them.',
});
Object.assign(fr, {
  freeLine: 'Gratuit. Sans frais, pour toujours.',
  closeDayBtn: 'Indiquer fermé', openDayBtn: 'Ouvrir ce jour', dayClosedNow: '{day} : fermé', undo: 'Annuler', reopenDay: 'Rouvrir',
  lateLbl: 'Ouvert après minuit?', lateQ: '{day} : ouvert après minuit?',
  serviceDogsSub: 'Votre page indiquera « Pas de chiens (chiens d’assistance bienvenus) »',
  rightsStep: 'Cochez ceci, puis envoyez',
  specialTimeQ: 'À quelle heure? (facultatif)', specialTimeEx: 'de 10 h à 13 h pour le brunch du dimanche. Laissez vide si c’est offert toute la journée.', specialTimeSame: 'L’heure de début et l’heure de fin sont les mêmes. Vérifiez-les ou effacez-les.',
});

// The one time promise (pub test 6, 2026-11-10: the essentials took a careful owner about 30 minutes, not 10 to 15).
// The start screen, the green card and the help topic all use these exact words.
en.timeLine = 'About 10 minutes. You can stop any time and carry on later.';
fr.timeLine = 'Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.';

// Ninth first-time pub test (2026-11-10; drafts/fresh-eyes-pub9-2026-11-10/REPORT.md). Shared with restaurants.
Object.assign(en, {
  untilClose: 'Until close', untilCloseShort: 'close', closeUnknown: 'We don’t have your closing time for {day}. Please pick an end time instead, or add your hours first.',
  noGames: 'No games', noGamesSub: 'No pool, darts or other games',
  staffLine: 'Managers and staff can use this link too. Each person can make their own login from it, and you’ll all see each other under “People with access”.',
  staffLineIn: 'Managers and staff can have their own login: send them your private edit link. You’ll see them under “People with access”.',
  photoEarlier: 'Move photo {n} earlier', photoLater: 'Move photo {n} later', photoOrderHint: 'Your page shows your photos in this order, after your main photo. Use ◀ ▶ to change it. You can change it later on your edit page too.',
  bookLinkLabel: 'Booking link (optional)', bookLinkEx: 'opentable.ca/r/yourplace or your website’s booking page', bookLinkHint: 'This is the link behind the Book button on your page. We check a new link first, usually within a day.',
  linkInLine: 'That looks like your booking link. It works best in its own box, so your page shows a Book button.', moveLink: 'Move it to the booking link box',
  charsLeft: '{n} characters left', charLeft1: '1 character left', charsOver: '{n} characters too many', charOver1: '1 character too many',
});
Object.assign(fr, {
  untilClose: 'Jusqu’à la fermeture', untilCloseShort: 'la fermeture', closeUnknown: 'Nous n’avons pas votre heure de fermeture du {day}. Choisissez plutôt une heure de fin, ou ajoutez d’abord vos heures.',
  noGames: 'Pas de jeux', noGamesSub: 'Pas de billard, de fléchettes ni d’autres jeux',
  staffLine: 'Les gérants et le personnel peuvent aussi utiliser ce lien. Chaque personne peut créer son propre compte à partir de celui-ci, et vous vous verrez tous sous « Personnes ayant accès ».',
  staffLineIn: 'Les gérants et le personnel peuvent avoir leur propre compte : envoyez-leur votre lien de modification privé. Vous les verrez sous « Personnes ayant accès ».',
  photoEarlier: 'Avancer la photo {n}', photoLater: 'Reculer la photo {n}', photoOrderHint: 'Votre page montre vos photos dans cet ordre, après votre photo principale. Utilisez ◀ ▶ pour le changer. Vous pourrez aussi le changer plus tard sur votre page de modification.',
  bookLinkLabel: 'Lien de réservation (facultatif)', bookLinkEx: 'opentable.ca/r/votreendroit ou la page de réservation de votre site', bookLinkHint: 'C’est le lien du bouton Réserver de votre page. Nous vérifions d’abord un nouveau lien, en général d’ici un jour.',
  linkInLine: 'On dirait votre lien de réservation. Il fonctionne mieux dans sa propre case, pour que votre page affiche un bouton Réserver.', moveLink: 'Le déplacer dans la case du lien de réservation',
  charsLeft: 'Il reste {n} caractères', charLeft1: 'Il reste 1 caractère', charsOver: '{n} caractères de trop', charOver1: '1 caractère de trop',
});

// Cafés (Dayton, 2026-11-10; drafts/cafe-portal-2026-11-10/SPEC-cafes.md, "Decided"): café words and the café-only
// screens, laid over the words above for a café's setup (server.js renderOwnerSetupPage). Restaurants and pubs never see
// these. {words} is the price wording for the café's kind ("a coffee and a pastry", "a single scoop", "one drink"...).
en.cafe = {
  hiLead: 'Let’s get your café’s page ready, one question at a time. About 10 minutes. You can stop any time and carry on later.',
  labels: { cuisine: 'Kind of café and what you serve', spend: 'Price per person', stay: 'Staying a while', order: 'Ordering', diet: 'Dietary details', coffee: 'Your coffee', sellout: 'Sells out early?' },
  photosLead: 'Your counter, your coffee, your baking. Three photos is perfect.',
  kindQ: 'What kind of café is it?', kindLead: 'Pick the one that fits best. Chocolatiers and donut shops: pick “Dessert & sweets”.',
  kindGuess: 'We picked “{kind}” from your name. Tap another one if it’s not right. Nothing is saved until you tap Next.',
  kindNeed: 'Please tap the one that fits best.', kindNext: 'Next: what you serve',
  serveQ: 'What do you serve?', serveLead: 'Tap all that apply.', serveNeed: 'Please tap at least one, or tap Skip.', saveServe: 'Save',
  styleMore: 'Add a food style (optional)', styleLead: 'For example French or Ukrainian. Pick up to 3.', styleNone: 'No food style picked. That’s fine.',
  savedCuisine: 'Your kind of café and what you serve are on your page now.',
  spendQ: 'About how much is {words}?', spendLead: 'Before tax and tip. Your page will say “About ${n} for {words}”.',
  laptopQ: 'When are laptops welcome?', laptopLead: 'People who want to work for a while look for this. Pick what fits your café.',
  laptops: { all_day: 'All day', not_busy: 'Not at busy times', none: 'No laptops' },
  laptopSub: { all_day: 'Your page shows “Laptop friendly”', not_busy: 'Your page says “Laptops welcome, except at busy times”', none: 'Nothing about laptops shows on your page' },
  laptopNeed: 'Please tap one of the three.',
  stayQ: 'Staying a while', stayLead: 'People looking for a seat, a quiet corner or a place to work check this.',
  seatsQ: 'Seats inside?', seats: { takeout: 'Takeout only', few: 'A few seats', lots: 'Lots of seats' }, laptopsQ: 'Laptops?',
  stayExtras: 'Also true?', outlets: 'Power outlets for guests', quiet: 'A quiet spot', stayNeed: 'Please tap an answer for seats or laptops, or tap Skip.',
  orderQ: 'How can people order?', orderLead: 'Tap all that apply.', orderOnline: 'Order online', orderUrlLabel: 'Your online ordering link',
  orderUrlEx: 'yourcafe.com/order, or your Square or DoorDash page', preorder: 'Custom cakes and pre-orders',
  preorderHowLabel: 'How do people pre-order? (optional)', preorderHowEx: 'Call us 48 hours ahead', preorderUrlLabel: 'Pre-order link (optional)',
  linkHint: 'We check a new link first, usually within a day. Everything else is on your page right away.',
  counterOnly: 'Order at the counter only', counterOnlySub: 'No online ordering or pre-orders', counterOnlySubNoCakes: 'No online ordering', orderNeed: 'Please tap at least one, or tap “Order at the counter only”.',
  orderUrlNeed: 'Please type your ordering link, or untick “Order online”.', badLink: 'Please check the link, for example yourcafe.com/order.',
  dietQ: 'Dietary details', dietLead: 'Visitors with allergies or diets check this before they come.',
  milksQ: 'Dairy-free milks?', milkExtraQ: 'Do they cost extra?', milkExtra: { no: 'No extra charge', yes: 'Yes, extra' },
  gfQ: 'Gluten-free baking?', gf: { dedicated: 'Yes, from a gluten-free kitchen', shared: 'Yes, made in a shared kitchen', none: 'No, nothing gluten-free' },
  dietMore: 'Also true?', veganBaking: 'Vegan baking', nutFree: 'Nut-free options', dietNeed: 'Please tap at least one, or tap Skip.',
  coffeeQ: 'Your coffee', coffeeLead: 'Coffee lovers like to know where the beans come from.', roastOwn: 'We roast our own beans',
  sourceLabel: 'Our beans come from… (optional)', sourceEx: 'A local roaster’s name', beansForSale: 'Beans for sale', coffeeNeed: 'Please tap an answer or type where your beans come from, or tap Skip.',
  selloutQ: 'Anything that sells out early?', selloutLead: 'It shows as a tip on your page, so people come in time.', selloutLabel: 'What sells out, and when',
  selloutEx: 'Cinnamon buns usually gone by 11', selloutNo: 'Nothing sells out',
  noLabels: { sellout: 'nothing sells out', order: 'order at the counter only' },
  specialsQ: 'Any daily specials?', specialsLead: 'Like a loyalty card, or $1 off any drink before 9 AM.',
  musicQ: 'Anything on at your café?', musicLead: 'Like open mic, live music, art on the walls or a workshop.',
  knownEx: 'Cinnamon buns and the window seats', igLead: 'Type your Instagram name, like @yourcafe.',
  groupsLead: 'Book clubs, meetings, a birthday coffee.', storyEx: 'A small bakery café by the lake. Everything is baked here each morning, and the window seats catch the sun.',
  happyQ: 'Do you have a happy hour?', styleDone: 'Done', aPersonCafe: 'about ${n} for {words}', noWifi: 'No Wi-Fi', noWifiSub: 'We don’t have Wi-Fi for guests',
};
fr.cafe = {
  hiLead: 'Préparons la page de votre café, une question à la fois. Environ 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { cuisine: 'Genre de café et ce que vous servez', spend: 'Prix par personne', stay: 'Rester un moment', order: 'Commander', diet: 'Détails alimentaires', coffee: 'Votre café', sellout: 'Épuisé tôt?' },
  photosLead: 'Votre comptoir, votre café, vos pâtisseries. Trois photos, c’est parfait.',
  kindQ: 'Quel genre de café est-ce?', kindLead: 'Choisissez celui qui convient le mieux. Chocolatiers et beigneries : choisissez « Desserts et sucreries ».',
  kindGuess: 'Nous avons choisi « {kind} » d’après votre nom. Touchez-en un autre s’il ne convient pas. Rien n’est enregistré avant que vous touchiez Suivant.',
  kindNeed: 'Touchez celui qui convient le mieux.', kindNext: 'Suivant : ce que vous servez',
  serveQ: 'Que servez-vous?', serveLead: 'Touchez tout ce qui s’applique.', serveNeed: 'Touchez au moins une réponse, ou touchez Passer.', saveServe: 'Enregistrer',
  styleMore: 'Ajouter un style de cuisine (facultatif)', styleLead: 'Par exemple française ou ukrainienne. Choisissez-en jusqu’à 3.', styleNone: 'Aucun style de cuisine choisi. C’est correct.',
  savedCuisine: 'Votre genre de café et ce que vous servez sont sur votre page maintenant.',
  spendQ: 'Combien coûte environ {words}?', spendLead: 'Avant taxes et pourboire. Votre page indiquera « Environ {n} $ pour {words} ».',
  laptopQ: 'Quand les ordinateurs portables sont-ils bienvenus?', laptopLead: 'Les gens qui veulent travailler un moment cherchent cette information. Choisissez ce qui convient à votre café.',
  laptops: { all_day: 'Toute la journée', not_busy: 'Pas aux heures de pointe', none: 'Pas d’ordinateurs portables' },
  laptopSub: { all_day: 'Votre page affiche « Ordinateurs portables bienvenus »', not_busy: 'Votre page indique « Ordinateurs portables bienvenus, sauf aux heures de pointe »', none: 'Rien sur les ordinateurs portables ne s’affiche sur votre page' },
  laptopNeed: 'Touchez l’une des trois réponses.',
  stayQ: 'Rester un moment', stayLead: 'Les gens qui cherchent une place, un coin tranquille ou un endroit pour travailler vérifient ceci.',
  seatsQ: 'Des places à l’intérieur?', seats: { takeout: 'Pour emporter seulement', few: 'Quelques places', lots: 'Beaucoup de places' }, laptopsQ: 'Ordinateurs portables?',
  stayExtras: 'Aussi vrai?', outlets: 'Prises électriques pour les clients', quiet: 'Un coin tranquille', stayNeed: 'Touchez une réponse pour les places ou les ordinateurs, ou touchez Passer.',
  orderQ: 'Comment les gens peuvent-ils commander?', orderLead: 'Touchez tout ce qui s’applique.', orderOnline: 'Commande en ligne', orderUrlLabel: 'Votre lien de commande en ligne',
  orderUrlEx: 'votrecafe.com/commande, ou votre page Square ou DoorDash', preorder: 'Gâteaux sur commande et précommandes',
  preorderHowLabel: 'Comment précommander? (facultatif)', preorderHowEx: 'Appelez-nous 48 heures à l’avance', preorderUrlLabel: 'Lien de précommande (facultatif)',
  linkHint: 'Nous vérifions d’abord un nouveau lien, en général d’ici un jour. Tout le reste est sur votre page tout de suite.',
  counterOnly: 'Commande au comptoir seulement', counterOnlySub: 'Ni commande en ligne, ni précommandes', counterOnlySubNoCakes: 'Pas de commande en ligne', orderNeed: 'Touchez au moins une réponse, ou touchez « Commande au comptoir seulement ».',
  orderUrlNeed: 'Écrivez votre lien de commande, ou décochez « Commande en ligne ».', badLink: 'Vérifiez le lien, par exemple votrecafe.com/commande.',
  dietQ: 'Détails alimentaires', dietLead: 'Les visiteurs qui ont des allergies ou un régime vérifient ceci avant de venir.',
  milksQ: 'Laits sans produits laitiers?', milkExtraQ: 'Coûtent-ils plus cher?', milkExtra: { no: 'Sans frais', yes: 'Oui, en supplément' },
  gfQ: 'Options sans gluten?', gf: { dedicated: 'Oui, d’une cuisine sans gluten', shared: 'Oui, faites dans une cuisine partagée', none: 'Non, rien sans gluten' },
  dietMore: 'Aussi vrai?', veganBaking: 'Pâtisseries véganes', nutFree: 'Options sans noix', dietNeed: 'Touchez au moins une réponse, ou touchez Passer.',
  coffeeQ: 'Votre café', coffeeLead: 'Les amateurs de café aiment savoir d’où viennent les grains.', roastOwn: 'Nous torréfions nos propres grains',
  sourceLabel: 'Nos grains viennent de… (facultatif)', sourceEx: 'Le nom d’un torréfacteur local', beansForSale: 'Grains en vente', coffeeNeed: 'Touchez une réponse ou écrivez d’où viennent vos grains, ou touchez Passer.',
  selloutQ: 'Quelque chose s’épuise tôt?', selloutLead: 'Cela s’affiche comme un conseil sur votre page, pour que les gens arrivent à temps.', selloutLabel: 'Ce qui s’épuise, et quand',
  selloutEx: 'Les brioches à la cannelle partent souvent avant 11 h', selloutNo: 'Rien ne s’épuise',
  noLabels: { sellout: 'rien ne s’épuise', order: 'commande au comptoir seulement' },
  specialsQ: 'Des spéciaux du jour?', specialsLead: 'Comme une carte de fidélité, ou 1 $ de rabais sur toute boisson avant 9 h.',
  musicQ: 'Il se passe quelque chose à votre café?', musicLead: 'Comme une scène ouverte, de la musique en direct, de l’art aux murs ou un atelier.',
  knownEx: 'Les brioches à la cannelle et les places près de la fenêtre', igLead: 'Écrivez votre nom Instagram, comme @votrecafe.',
  groupsLead: 'Clubs de lecture, réunions, un café d’anniversaire.', storyEx: 'Un petit café-boulangerie au bord du lac. Tout est cuit ici chaque matin, et les places près de la fenêtre ont le soleil.',
  happyQ: 'Avez-vous un 5 à 7?', styleDone: 'Terminé', aPersonCafe: 'environ {n} $ pour {words}', noWifi: 'Pas de Wi-Fi', noWifiSub: 'Nous n’avons pas de Wi-Fi pour les clients',
};

// First café test (Dayton, 2026-11-11; drafts/fresh-eyes-cafe1-2026-11-11/REPORT.md). Shared words first, then café words.
// One set of success words (item 11): "It's on your page now" for what goes live, "We'll add it within a day" for what we
// check first. While prices aren't public (AVG_SPEND_PUBLIC off) the price question promises nothing (item 4).
Object.assign(en, {
  savedDay: 'We’ll add it within a day.', photosSent: '✓ {n} photos sent. We’ll add them within a day.',
  // Café test 3 (2026-11-11): plainer.
  sentMeans: 'We check it first, then add it to your page within a day.',
  savedFbName: 'We’ll find your Facebook link and add it within a day.', savedIgName: 'We’ll add your Instagram link within a day.',
  savedMenuSocialName: 'We’ll find your menu on that page and add it within a day.',
  phoneRestSite: 'We’ll add your website within a day, after we check it.', phoneRestAddr: 'We’ll add your new address within a day, after we check it.',
  phoneRestBoth: 'We’ll add your new address and website within a day, after we check them.',
  savedSpendOff: 'Thanks, it’s saved. Prices don’t show on pages yet. Your price will show when they do.', stSoon: 'saved (prices aren’t on pages yet)',
  helpSpend: 'Prices aren’t shown on pages yet. We’ll use yours when they are.',
  snapSub: 'Snap your menu (a board or each page)',
  closeYearly: 'Every year', closeYearlySub: 'Ticked: we also mark the same dates next year, like the holidays.', closeEnds: 'Closed {a} to {b}', addedYearly: '{x} (this year and next)',
});
en.st = Object.assign({}, en.st, { day: 'we’ll add it within a day' });
en.spendLeadOff = en.spendLead;
Object.assign(fr, {
  savedDay: 'Nous l’ajouterons d’ici un jour.', photosSent: '✓ {n} photos envoyées. Nous les ajouterons d’ici un jour.',
  sentMeans: 'Nous vérifions d’abord, puis nous l’ajoutons à votre page d’ici un jour.',
  savedFbName: 'Nous trouverons le lien de votre page Facebook et l’ajouterons d’ici un jour.', savedIgName: 'Nous ajouterons votre lien Instagram d’ici un jour.',
  savedMenuSocialName: 'Nous trouverons votre menu sur cette page et l’ajouterons d’ici un jour.',
  phoneRestSite: 'Nous ajouterons votre site Web d’ici un jour, après vérification.', phoneRestAddr: 'Nous ajouterons votre nouvelle adresse d’ici un jour, après vérification.',
  phoneRestBoth: 'Nous ajouterons votre nouvelle adresse et votre site Web d’ici un jour, après vérification.',
  savedSpendOff: 'Merci, c’est enregistré. Les prix ne s’affichent pas encore sur les pages. Votre prix s’affichera à ce moment-là.', stSoon: 'enregistré (les prix ne sont pas encore sur les pages)',
  helpSpend: 'Les prix ne sont pas encore affichés sur les pages. Nous utiliserons le vôtre quand ils le seront.',
  snapSub: 'Un tableau ou chaque page',
  closeYearly: 'Chaque année', closeYearlySub: 'Si coché, nous indiquons aussi les mêmes dates l’an prochain, comme pour les jours fériés.', closeEnds: 'Fermé du {a} au {b}', addedYearly: '{x} (cette année et l’an prochain)',
});
fr.st = Object.assign({}, fr.st, { day: 'nous l’ajouterons d’ici un jour' });
// Winery test 3 (2026-11-12): « Photos · nous les ajouterons d’ici un jour » (plural).
en.stDayPlural = 'we’ll add them within a day'; fr.stDayPlural = 'nous les ajouterons d’ici un jour';
fr.spendLeadOff = fr.spendLead;
Object.assign(en.cafe, {
  // Café test 3 (2026-11-11): the step is named for what it asks ("Price of one drink"), and no "for one person" beside it.
  spendLabel: 'Price of {words}', spendLeadOff: 'Before tax and tip.',
  // Café test 3 (2026-11-11): café examples, not restaurant ones (soup, brunch).
  specialEx: 'Buy 9, get the 10th free', priceEx: '$1 off', specialsTypeQ: 'Your specials',
  specialTimeEx: '7 AM to 9 AM for an early-morning deal. Leave it empty if it’s on all day.',
  laptopSub: Object.assign({}, en.cafe.laptopSub, { none: 'Your page says “No laptops: a place to talk”' }),
  noWifiSub: 'Your page says “No Wi-Fi: a place to talk”',
  dietNoteLabel: 'Anything to add? (optional)', dietNoteEx: 'Oat & almond milk +50¢ · Gluten-free: macarons only',
});
Object.assign(fr.cafe, {
  spendLabel: 'Prix : {words}', spendLeadOff: 'Avant taxes et pourboire.',
  specialEx: 'Achetez-en 9, le 10e est gratuit', priceEx: '1 $ de rabais', specialsTypeQ: 'Vos spéciaux',
  specialTimeEx: 'de 7 h à 9 h pour un spécial du matin. Laissez vide si c’est offert toute la journée.',
  laptopSub: Object.assign({}, fr.cafe.laptopSub, { none: 'Votre page indique « Pas d’ordinateurs portables : un endroit pour discuter »' }),
  noWifiSub: 'Votre page indique « Pas de Wi-Fi : un endroit pour discuter »',
  dietNoteLabel: 'Autre chose à ajouter? (facultatif)', dietNoteEx: 'Lait d’avoine et d’amande +50 ¢ · Sans gluten : macarons seulement',
});

// Second first-time café test (Dayton, 2026-11-11; drafts/fresh-eyes-cafe2-2026-11-11/REPORT.md). Shared words first.
// "We're closed part of the year" in the Hours step (every type), month + day pickers that repeat every year, and one
// yearly rule for "Every year" closures.
Object.assign(en, {
  allYearClosed: 'We’re closed part of the year', allYearClosedSub: 'Like open spring to fall. You pick the dates.',
  openQ: 'When are you open each year?', openLead: 'Outside these dates your page says “Closed for the season”, and when you reopen.',
  openFrom: 'Open from', openTo: 'Open until (your last day)', repeatsYearly: 'These dates repeat every year. No need to pick a year.',
  openSame: 'Save: same hours all season', openSameSub: 'The hours you just set', openSummer: 'Save, and add different summer hours', openSummerSub: 'Like longer hours in July and August', openPart: 'Save, and add different hours for part of the season', openPartSub: 'Like longer hours over Christmas, or night hours',
  openSaveOnly: 'Save these dates', openMonthsLink: 'Closed for whole months? Tap the months instead',
  openNeed: 'Please pick the first and last day you’re open.', openSameDay: 'The first and last day are the same. Please check them.',
  openNow: 'Open {a} to {b} every year', openChange: 'Change', partYearBtn: '+ We’re closed part of the year (pick your open dates)',
  mdMonth: 'Month', mdDay: 'Day',
  everyYearRow: 'Every year: {a} – {b}', yearlyTooLong: 'A yearly closure must be shorter than a year. Please pick a shorter closure.',
  closeYearlySub: 'Ticked: saved once as a yearly closure, the same dates every year.', addedYearly: '{x} (every year)',
});
Object.assign(fr, {
  allYearClosed: 'Nous fermons une partie de l’année', allYearClosedSub: 'Par exemple ouvert du printemps à l’automne. Vous choisissez les dates.',
  openQ: 'Quand êtes-vous ouverts chaque année?', openLead: 'En dehors de ces dates, votre page indique « Fermé pour la saison » et la date de réouverture.',
  openFrom: 'Ouvert à partir du', openTo: 'Ouvert jusqu’au (votre dernier jour)', repeatsYearly: 'Ces dates reviennent chaque année. Pas besoin de choisir l’année.',
  openSame: 'Enregistrer : mêmes heures toute la saison', openSameSub: 'Les heures que vous venez d’indiquer', openSummer: 'Enregistrer et ajouter des heures d’été différentes', openSummerSub: 'Comme des heures plus longues en juillet et août', openPart: 'Enregistrer et ajouter des heures différentes pour une partie de la saison', openPartSub: 'Comme des heures plus longues à Noël, ou des heures de soirée',
  openSaveOnly: 'Enregistrer ces dates', openMonthsLink: 'Fermé des mois entiers? Touchez plutôt les mois',
  openNeed: 'Choisissez le premier et le dernier jour d’ouverture.', openSameDay: 'Le premier et le dernier jour sont les mêmes. Vérifiez-les.',
  openNow: 'Ouvert du {a} au {b} chaque année', openChange: 'Modifier', partYearBtn: '+ Nous fermons une partie de l’année (choisissez vos dates d’ouverture)',
  mdMonth: 'Mois', mdDay: 'Jour',
  everyYearRow: 'Chaque année : du {a} au {b}', yearlyTooLong: 'Une fermeture annuelle doit durer moins d’un an. Choisissez une fermeture plus courte.',
  closeYearlySub: 'Si coché, ces dates reviennent chaque année.', addedYearly: '{x} (chaque année)',
});

// Café words by kind (café test 2, 2026-11-11): the photos prompt and the story example for each of the 11 kinds in
// SPEC-cafes.md, gelato's own dietary questions, "No seats inside" and "No washroom" on "What you offer".
Object.assign(en.cafe, {
  // Café test 3 (2026-11-11): cafeKinds, not kinds (that name replaced the weekly-event kinds, so their buttons were blank).
  cafeKinds: {
    'Coffee shop': { photos: 'Your counter, your coffee, your seats. Three photos is perfect.', story: 'A small coffee shop on the main street. Beans from a local roaster, and the window seats catch the morning sun.' },
    Bakery: { photos: 'Your shop front, your bread and pastries, your counter. Three photos is perfect.', story: 'A family bakery on Main Street. The bread comes out of the oven at 7, and the croissants sell out by noon.' },
    'Bakery café': { photos: 'Your counter, your coffee, your baking. Three photos is perfect.', story: 'A small bakery café by the lake. Everything is baked here each morning, and the window seats catch the sun.' },
    Roastery: { photos: 'Your roaster, your coffee bar, a cup being poured. Three photos is perfect.', story: 'We roast our beans right here in small batches. Come in for a pour-over, and take a bag home.' },
    'Tea house': { photos: 'Your tea room, your teapots and cups, your tea wall. Three photos is perfect.', story: 'A quiet tea room with over 40 loose-leaf teas. Sit by the window with a pot, or take a tin home.' },
    'Bubble tea': { photos: 'Your shop front, a few drinks, your menu board. Three photos is perfect.', story: 'Bubble tea made to order, with fresh tapioca pearls through the day. Try the brown sugar milk tea.' },
    'Ice cream & gelato': { photos: 'Your shop front, your gelato case, a cone. Three photos is perfect.', story: 'Gelato made here every morning, with 24 flavours in the case and dairy-free sorbets too. Right on the lake walk.' },
    'Dessert & sweets': { photos: 'Your shop front, your display case, a favourite treat. Three photos is perfect.', story: 'Cakes, macarons and chocolates, made here by hand. Order a custom cake, or pick a box of treats to take home.' },
    'Brunch café': { photos: 'Your room, a brunch plate, your coffee. Three photos is perfect.', story: 'Brunch all day: eggs Benedict, big pancakes and good coffee. Grab a patio table on a sunny morning.' },
    'Juice & smoothie bar': { photos: 'Your counter, a few drinks, your fruit. Three photos is perfect.', story: 'Fresh juices and smoothies made to order, plus acai bowls. Grab one on your way to the beach.' },
    'Deli & sandwiches': { photos: 'Your counter, a sandwich, your deli case. Three photos is perfect.', story: 'Sandwiches made to order on bread from down the street, and soup every day. Call ahead and it’s ready.' },
  },
  servePre: 'We ticked “{x}” for your kind of café. Untick it if it’s not right.',
  iceDfQ: 'Dairy-free or vegan?', dfSorbet: 'Dairy-free sorbet', veganIce: 'Vegan gelato or ice cream',
  gfConesQ: 'Gluten-free?', gfCones: { cups: 'Gluten-free in a cup (our cones have gluten)', cones: 'Gluten-free cones too' },
  nutFreeIce: 'Nut-free flavours', dietNoteExIce: 'Sorbets are vegan · Ask for a clean scoop',
  noWifiSubTakeout: 'Your page says “No Wi-Fi”',
  noWashroom: 'No customer washroom', noWashroomSub: 'Only for our records. It isn’t shown on your page.',
  takeoutOnly: 'No seats inside (takeout only)', takeoutOnlySub: 'Your page says “Takeout only”',
});
Object.assign(fr.cafe, {
  // Café test 3 (2026-11-11): cafeKinds, not kinds (that name replaced the weekly-event kinds, so their buttons were blank).
  cafeKinds: {
    'Coffee shop': { photos: 'Votre comptoir, votre café, vos places assises. Trois photos, c’est parfait.', story: 'Un petit café sur la rue principale. Des grains d’un torréfacteur local, et les places près de la fenêtre ont le soleil du matin.' },
    Bakery: { photos: 'Votre devanture, vos pains et pâtisseries, votre comptoir. Trois photos, c’est parfait.', story: 'Une boulangerie familiale sur la rue Main. Le pain sort du four à 7 h, et les croissants sont épuisés avant midi.' },
    'Bakery café': { photos: 'Votre comptoir, votre café, vos pâtisseries. Trois photos, c’est parfait.', story: 'Un petit café-boulangerie au bord du lac. Tout est cuit ici chaque matin, et les places près de la fenêtre ont le soleil.' },
    Roastery: { photos: 'Votre torréfacteur, votre bar à café, une tasse qu’on verse. Trois photos, c’est parfait.', story: 'Nous torréfions nos grains ici, en petits lots. Venez prendre un café filtre, et repartez avec un sac.' },
    'Tea house': { photos: 'Votre salon de thé, vos théières et tasses, votre mur de thés. Trois photos, c’est parfait.', story: 'Un salon de thé tranquille avec plus de 40 thés en vrac. Asseyez-vous près de la fenêtre avec une théière, ou rapportez une boîte.' },
    'Bubble tea': { photos: 'Votre devanture, quelques boissons, votre menu. Trois photos, c’est parfait.', story: 'Du thé aux perles fait sur commande, avec des perles de tapioca fraîches toute la journée. Essayez le thé au lait à la cassonade.' },
    'Ice cream & gelato': { photos: 'Votre devanture, votre comptoir à gelato, un cornet. Trois photos, c’est parfait.', story: 'Du gelato fait ici chaque matin, 24 saveurs au comptoir et des sorbets sans produits laitiers. Juste sur la promenade du lac.' },
    'Dessert & sweets': { photos: 'Votre devanture, votre vitrine, une gâterie préférée. Trois photos, c’est parfait.', story: 'Gâteaux, macarons et chocolats faits ici à la main. Commandez un gâteau, ou choisissez une boîte de gâteries à emporter.' },
    'Brunch café': { photos: 'Votre salle, une assiette de brunch, votre café. Trois photos, c’est parfait.', story: 'Brunch toute la journée : œufs bénédictine, grosses crêpes et bon café. Prenez une table sur la terrasse un matin ensoleillé.' },
    'Juice & smoothie bar': { photos: 'Votre comptoir, quelques boissons, vos fruits. Trois photos, c’est parfait.', story: 'Jus et smoothies frais faits sur commande, et des bols açaï. Prenez-en un en allant à la plage.' },
    'Deli & sandwiches': { photos: 'Votre comptoir, un sandwich, votre comptoir de charcuterie. Trois photos, c’est parfait.', story: 'Des sandwichs faits sur commande avec le pain de la boulangerie voisine, et une soupe chaque jour. Appelez d’avance et c’est prêt.' },
  },
  servePre: 'Nous avons coché « {x} » pour votre genre de café. Décochez-le s’il ne convient pas.',
  iceDfQ: 'Sans produits laitiers ou végane?', dfSorbet: 'Sorbet sans produits laitiers', veganIce: 'Gelato ou crème glacée véganes',
  gfConesQ: 'Sans gluten?', gfCones: { cups: 'Sans gluten dans une coupe (nos cornets contiennent du gluten)', cones: 'Cornets sans gluten aussi' },
  nutFreeIce: 'Saveurs sans noix', dietNoteExIce: 'Les sorbets sont véganes · Demandez une cuillère propre',
  noWifiSubTakeout: 'Votre page indique « Pas de Wi-Fi »',
  noWashroom: 'Pas de toilettes pour les clients', noWashroomSub: 'Seulement pour nos dossiers. Ce n’est pas affiché sur votre page.',
  takeoutOnly: 'Pas de places à l’intérieur (pour emporter seulement)', takeoutOnlySub: 'Votre page indique « Pour emporter seulement »',
});

// "Our menu changes daily" (café test 2, 2026-11-11), neutral menu examples and the Instagram name from the menu answer.
Object.assign(en, {
  menuSocialEx: '@yourname, or the link to your page or post',
  menuDaily: 'Our menu changes daily', menuDailyIce: 'Our flavours change daily', menuDailySub: 'See Instagram, Facebook or the board in the shop',
  menuDailyQ: 'Where do people see today’s menu?', menuDailyQIce: 'Where do people see today’s flavours?', menuDailyLead: 'Tap one. Your page says so, and it counts as your menu.',
  menuDailyWhere: { instagram: 'On our Instagram', facebook: 'On our Facebook page', board: 'On the board in the shop' },
  menuDailyLine: 'Our menu changes daily: ', menuDailyLineIce: 'Flavours change daily: ', menuDailySee: { instagram: 'see Instagram', facebook: 'see Facebook', board: 'see the board in the shop' },
  menuDailyShows: 'Your page will say “{x}”.', savedMenuDaily: 'It’s on your page now: “{x}”.',
  igFromMenu: 'From your menu answer: {x}. Tap Save if it’s right.',
});
Object.assign(fr, {
  menuSocialEx: '@votrenom, ou le lien de votre page ou publication',
  menuDaily: 'Notre menu change chaque jour', menuDailyIce: 'Nos saveurs changent chaque jour', menuDailySub: 'Voir Instagram, Facebook ou le tableau en boutique',
  menuDailyQ: 'Où les gens voient-ils le menu du jour?', menuDailyQIce: 'Où les gens voient-ils les saveurs du jour?', menuDailyLead: 'Touchez-en un. Votre page l’indique, et cela compte comme votre menu.',
  menuDailyWhere: { instagram: 'Sur notre Instagram', facebook: 'Sur notre page Facebook', board: 'Sur le tableau en boutique' },
  menuDailyLine: 'Le menu change chaque jour : ', menuDailyLineIce: 'Les saveurs changent chaque jour : ', menuDailySee: { instagram: 'voir Instagram', facebook: 'voir Facebook', board: 'voir le tableau en boutique' },
  menuDailyShows: 'Votre page indiquera « {x} ».', savedMenuDaily: 'C’est sur votre page maintenant : « {x} ».',
  igFromMenu: 'D’après votre réponse sur le menu : {x}. Touchez Enregistrer si c’est bien ça.',
});

// Cents on the café price (café test 2, 2026-11-11).
Object.assign(en, { centsLabel: 'Cents', centsLess: '25 cents less', centsMore: '25 cents more', centsDown: '−25¢', centsUp: '+25¢' });
Object.assign(fr, { centsLabel: 'Cents', centsLess: '25 cents de moins', centsMore: '25 cents de plus', centsDown: '−\u202f25\u00a0¢', centsUp: '+\u202f25\u00a0¢' });

// Fourth first-time café test (Dayton, 2026-11-11): café words that fit a takeout window or a café with no patio.
Object.assign(en.cafe, {
  quickDogsWindow: ['Dogs welcome at the window', 'Dog treats at the window'], quickDogsNoPatio: ['Dogs welcome inside', 'Dogs outside only', 'Water bowls at the door'],
  photosTakeout: 'Your window, your coffee, your sign. Three photos is perfect.',
  // One name for a café's specials (the tile said "Weekly specials", the question "Any daily specials?").
  specialsQ: 'Any specials?',
});
en.cafe.labels = Object.assign({}, en.cafe.labels, { specials: 'Specials' });
en.cafe.noLabels = Object.assign({}, en.cafe.noLabels, { specials: 'no specials' });
Object.assign(fr.cafe, {
  quickDogsWindow: ['Chiens bienvenus au comptoir', 'Gâteries pour chiens au comptoir'], quickDogsNoPatio: ['Chiens bienvenus à l’intérieur', 'Chiens à l’extérieur seulement', 'Bols d’eau à l’entrée'],
  photosTakeout: 'Votre comptoir extérieur, votre café, votre enseigne. Trois photos, c’est parfait.',
  specialsQ: 'Des spéciaux?',
});
fr.cafe.labels = Object.assign({}, fr.cafe.labels, { specials: 'Spéciaux' });
fr.cafe.noLabels = Object.assign({}, fr.cafe.noLabels, { specials: 'pas de spéciaux' });

// Fourth first-time café test (Dayton, 2026-11-11; drafts/fresh-eyes-cafe4-2026-11-11/REPORT.md). Shared words.
Object.assign(en, {
  holCovered: 'Covered by your closed dates', holSeason: 'You’re closed for the season',
  // The Facebook link goes on the page as soon as it's saved ("It's on your page now"); only a page name waits for us.
  fbWhy: 'Paste the link and it shows on your page right away. Only know the name? Type it and we’ll find the link.',
  fbFromSite: 'That’s your Facebook page. We’ve added it as your Facebook link.', fbFromWebsite: 'Your website is your Facebook page, so we filled it in here. Change it if it’s not right.', igFromWebsite: 'Your website is your Instagram, so we filled it in here. Change it if it’s not right.', menuFbKnown: 'Your Facebook: {x}',
  sendBeforeLeave: 'Tap Send before you leave this screen.',
  // The price question while prices aren't on pages (AVG_SPEND_PUBLIC off): why we ask, and an after-save line that says
  // what it's for ("Prices don't show on pages yet" made it sound pointless).
  spendWhyOff: 'We’ll use this to show your price range once prices go on pages.',
  savedSpendOff: 'Your price will show as your price range when prices go on pages.',
});
Object.assign(fr, {
  holCovered: 'Compris dans vos dates de fermeture', holSeason: 'Vous êtes fermé pour la saison',
  fbWhy: 'Collez le lien et il s’affiche sur votre page tout de suite. Vous connaissez seulement le nom? Écrivez-le et nous trouverons le lien.',
  fbFromSite: 'C’est votre page Facebook. Nous l’avons ajoutée comme votre lien Facebook.', fbFromWebsite: 'Votre site Web est votre page Facebook, alors nous l’avons inscrite ici. Modifiez-la si ce n’est pas la bonne.', igFromWebsite: 'Votre site Web est votre Instagram, alors nous l’avons inscrit ici. Modifiez-le si ce n’est pas le bon.', menuFbKnown: 'Votre Facebook : {x}',
  sendBeforeLeave: 'Touchez Envoyer avant de quitter cet écran.',
  spendWhyOff: 'Nous l’utiliserons pour afficher votre gamme de prix quand les prix seront sur les pages.',
  savedSpendOff: 'Votre prix s’affichera comme votre gamme de prix quand les prix seront sur les pages.',
});

// Café setup in 13 screens (Dayton, 2026-11-11: "seems like a lot of questions for a café"). Holidays and closures are the
// end of the Hours step, and Instagram and Facebook share one screen.
en.cafe.labels = Object.assign({}, en.cafe.labels, { hours: 'Hours and holidays', social: 'Instagram and Facebook' });
en.cafe.noLabels = Object.assign({}, en.cafe.noLabels, { social: 'not on Instagram or Facebook' });
Object.assign(en.cafe, {
  socialQ: 'Instagram and Facebook', socialLead: 'Fill in the ones you have. Your page links to them.',
  socialNeed: 'Please type your Instagram or Facebook, or tap an answer under each one.',
  hoursSavedNow: '✓ Your hours are saved.', hoursSentNow: '✓ Your hours are sent.',
});
fr.cafe.labels = Object.assign({}, fr.cafe.labels, { hours: 'Heures et jours fériés', social: 'Instagram et Facebook' });
fr.cafe.noLabels = Object.assign({}, fr.cafe.noLabels, { social: 'pas sur Instagram ni Facebook' });
Object.assign(fr.cafe, {
  socialQ: 'Instagram et Facebook', socialLead: 'Remplissez ceux que vous avez. Votre page y mène.',
  socialNeed: 'Écrivez votre Instagram ou votre Facebook, ou touchez une réponse sous chacun.',
  hoursSavedNow: '✓ Vos heures sont enregistrées.', hoursSentNow: '✓ Vos heures sont envoyées.',
});

// Fifth first-time café test (Dayton, 2026-11-12; drafts/fresh-eyes-cafe5-2026-11-12/REPORT.md). Shared words: no "Saved →
// Next" screens (the success line shows on the next question), "them" for more than one photo, a Sat–Sun copy button,
// a gentle photo-rights ask, and a price line that doesn't sound pointless.
Object.assign(en, {
  savedDayMany: 'We’ll add them within a day.', sentMeansMany: 'We check them first, then add them to your page within a day.',
  copyWeekend: 'Sat–Sun', rightsAsk: 'Tick this box, then tap Send.',
  photosBackAsk: 'Your photos aren’t sent yet. Tick the box and tap Send, or tap Back again to leave without them.',
  spendWhyOff: 'This helps visitors know what to expect. It will show on your page when we add prices.', savedSpendOff: 'Your price will show on your page when we add prices.',
});
Object.assign(fr, {
  savedDayMany: 'Nous les ajouterons d’ici un jour.', sentMeansMany: 'Nous les vérifions d’abord, puis nous les ajoutons à votre page d’ici un jour.',
  copyWeekend: 'Sam–dim', rightsAsk: 'Cochez cette case, puis touchez Envoyer.',
  photosBackAsk: 'Vos photos ne sont pas encore envoyées. Cochez la case et touchez Envoyer, ou touchez Retour de nouveau pour partir sans elles.',
  spendWhyOff: 'Cela aide les visiteurs à savoir à quoi s’attendre. Votre prix s’affichera sur votre page quand nous ajouterons les prix.', savedSpendOff: 'Votre prix s’affichera sur votre page quand nous ajouterons les prix.',
});

// Café test 6 (2026-11-12): the other season's hours, said on the "Are these still your hours?" screen.
Object.assign(en, { seasonHoursLine: '{kind} ({range}): {hours} ✓', everyDayHours: '{t} every day' });
Object.assign(en, { recapAppt: '({a} – {b}) · by appointment the rest of the year', recapOpen: '({a} – {b})', recapHours: 'Your hours', recapRest: 'Rest of the year', stSocialIgLive: 'Instagram on your page now, Facebook within a day', stSocialFbLive: 'Facebook on your page now, Instagram within a day' });
Object.assign(en, { recapSeason: 'Open {a} – {b}', recapUsual: 'Usual hours' });
Object.assign(fr, { recapSeason: 'Ouvert du {a} au {b}', recapUsual: 'Heures habituelles' });
Object.assign(fr, { seasonHoursLine: '{kind} ({range})\u00a0: {hours} ✓', everyDayHours: '{t} tous les jours' });
Object.assign(fr, { recapAppt: '({a} – {b}) · sur rendez-vous le reste de l’année', recapOpen: '({a} – {b})', recapHours: 'Vos heures', recapRest: 'Le reste de l’année', stSocialIgLive: 'Instagram sur votre page maintenant, Facebook d’ici un jour', stSocialFbLive: 'Facebook sur votre page maintenant, Instagram d’ici un jour' });

// Wineries (Dayton, 2026-11-12; drafts/winery-portal-2026-11-12/SPEC-wineries.md, "Decided"): winery words and the
// winery-only screens (Your winery, Tastings, Booking and groups, Experiences, the off-season by appointment), laid over
// the words above for a winery's setup (server.js renderOwnerSetupPage). Restaurants, pubs and cafés never see these.
// Like cafés, holidays end the Hours step and Instagram and Facebook are one screen (socialQ...).
en.winery = {
  hiLead: 'Let’s get your winery’s page ready, one question at a time. About 10 to 20 minutes. You can stop any time and carry on later.',
  timeLine: 'About 10 to 20 minutes. You can stop any time and carry on later.',
  labels: { hours: 'Hours and holidays', winery: 'Your winery', tastings: 'Tastings', visit: 'Booking and groups', photos: 'Photos', offer: 'What you offer',
    story: 'Your story and Known for', experiences: 'Experiences', menu: 'Tasting menu or wine list', social: 'Instagram and Facebook', door: 'Your tasting room door' },
  noLabels: { experiences: 'no extras', social: 'not on Instagram or Facebook' },
  stStoryKnown: 'Known for on your page, story within a day', stVisitLink: 'on your page, new booking link within a day',
  picnicFromFood: 'Picnic area is ticked from your “Food here” answer. Tap it if that’s wrong.',
  photosLead: 'Your tasting room, your view, the vines. Three photos is perfect.', photosNoMore: 'No, next: what you offer',
  // Your winery
  wkindQ: 'What kind of winery is it?', wkindLead: 'Pick the one visitors would use to describe you.', wkindNeed: 'Please tap the kind of winery that fits best.',
  wkindSubs: { 'Estate winery': 'Your own vineyard and tasting room', 'Boutique winery': 'Small and family run', 'Tasting room in town': 'A tasting room away from the vines',
    'Fruit or honey wines': 'Like fruit wines, mead or honey wine', 'Winery and cidery': 'Wine and cider made here' },
  foodQ: 'Food here?', foodLead: 'Pick the main one. Add the rest under Experiences.', foods: { none: 'None', snacks: 'Snacks or a cheese plate', picnic: 'Picnic area', restaurant: 'A restaurant or bistro' },
  ownPage: '{name} has its own page.', ownPageSub: 'Update its hours and menu there, with its own link. We won’t ask you for them twice.', ownPageLink: 'See its page: {name}',
  rnameLabel: 'Restaurant name', rnameEx: 'The Vineyard Bistro', rwhenLabel: 'When is it open? (optional)', rwhenEx: 'Thu–Mon from noon', rnameNeed: 'Please type your restaurant’s name, or tap another answer.',
  // Tastings
  feeQ: 'What does a tasting cost per person?', feeLead: 'It shows on your page and on your card right away.',
  feeGuess: 'Your card shows {x} now, from your website. Tap another price if it changed.', feeGuessVisit: 'Your website says {x}, so we picked it. Tap another price if it changed.', feeWaiting: 'You sent {x}. We’re checking it; it will show within a day.',
  feeFree: 'Free', feeOther: 'Other', feeLabel: 'Price in dollars', feeOver: 'A price over ${n} is checked first and shows within a day.',
  feeNeed: 'Please tap a price, or tap Other and type it, like 18.',
  waivedQ: 'Is it free if people buy wine?', waivedOpts: { yes: 'Yes, with a bottle', two: 'With 2 or more bottles', no: 'No' },
  feeSavedLive: 'Your tasting price is on your page and your card now.', feeSavedDay: 'We check prices over $75 first. It’ll show within a day.',
  feeCard: 'tastings {x} a person', feeCardFree: 'free tastings',
  // Booking and groups
  visitQ: 'How do people visit?', visitLead: 'Pick the one that fits most days.',
  visits: { walk_in: 'Walk-ins welcome', recommended: 'Booking recommended', needed: 'Booking needed', appointment: 'By appointment only' },
  visitSubs: { appointment: 'Your card says “By appointment · call ahead”' },
  bookLinkLabelWalkIn: 'Booking link (optional, e.g. for groups)',
  bookLinkEx: 'your website’s booking page', noBookLink: 'We don’t take bookings online', bookLinkBad: 'Please check the booking link, for example yourwinery.com/book.',
  groupsSizeQ: 'Groups: from what size should they book ahead?', groupsSizeLead: 'For example: “Groups of 8 or more, please book ahead”.',
  busesQ: 'Tour buses and limos?', busesLead: 'One answer for both. Take only one of them? Tap “Book ahead” so they contact you first.', buses: { welcome: 'Welcome', book: 'Book ahead', no: 'Not at this time' },
  visitNeed: 'Please tap how people visit, or tap Skip.', visitSavedLink: 'Your answers are on your page now. We check a new booking link first, usually within a day.',
  // Off-season by appointment (Hours)
  allYearAppt: 'In the off-season we’re open by appointment', allYearApptSub: 'Walk-in tastings part of the year, by appointment the rest',
  apptQ: 'When are you open for walk-in tastings?', apptLead: 'Outside these dates your card says “By appointment · call ahead”.',
  apptFrom: 'Walk-ins from', apptTo: 'Walk-ins until', apptSave: 'Save my hours', apptNeed: 'Please pick the first and last day of walk-in tastings.',
  apptNow: 'Walk-ins {a} – {b}, by appointment the rest of the year ✓',
  // Winery test 4 (2026-11-12): the one "no set hours" choice (Hours step), and what the page says after it.
  needOpenDayAppt: 'Please set at least one day you’re open. No set hours? Tap “We don’t have set hours” below.',
  noSetHours: 'We don’t have set hours. Visits are by appointment', noSetHoursNow: 'No set hours. Visits are by appointment ✓',
  noSetHoursSaved: 'Your old weekly hours are off your page. It says “By appointment · call ahead”.',
  apptHoursGone: 'By appointment only: your old weekly hours came off your page, so it only says “By appointment · call ahead”.',
  // Your story and Known for
  storyQ: 'Tell visitors about your winery', storyEx: 'A family winery on the Naramata Bench. We grow Pinot Noir and Chardonnay, and the patio looks over the lake.',
  knownQ: 'What are you known for?', knownLead: 'One line is perfect. It shows at the top of “Plan your visit”.', knownEx: 'Pinot Noir and Chardonnay from estate vines',
  storyKnownSaved: 'Your Known for line is on your page now. Your story will show within a day.',
  // Experiences
  expQ: 'Any experiences to book?', expLead: 'Up to two, like wine and cheese or a vineyard tour. They show in “Plan your visit”.',
  expN: 'Experience {n}', expNameLabel: 'Name', expTextLabel: 'Details (optional)', expQuick: ['Wine & cheese', 'Vineyard tour', 'Picnic baskets', 'Private tasting'],
  expEx1: '$45 a person, daily at 1 PM. Book ahead.', expEx2: 'A walk through the vines with the winemaker, about 1 hour.',
  expNone: 'We don’t offer extras', expNeed: 'Please type an experience, or tap “We don’t offer extras”.', expNameNeed: 'Please give each experience a name, like Wine & cheese.',
  // Tasting menu or wine list
  menuQ: 'How should we add your tasting menu or wine list?', menuLead: 'Pick the easiest one for you. It’s optional.', menuSentQ: 'Your wine list is sent ✓', menuNewer: 'Want to send a newer one?',
  upload: 'Upload my wine list (a file or photos)', snap: 'Take photos of my tasting menu', snapSub: 'Snap each page', web: 'My wine list is on my website',
  menuSocial: 'My wine list is on Facebook or Instagram', emailQ: 'Email your wine list to us', emailLead: 'Send a photo or a file of your tasting menu or wine list. Put “{name}” in the subject.',
  mailSubject: 'Wine list for {name}', menuSentEmail: '✓ You said you’ll email your wine list.', menuNote: 'Sent from the easy setup. Please add our tasting menu or wine list to our page.',
  // Instagram and Facebook on one screen, and the hours line on the holidays screen (as for cafés)
  // Winery test 1 (2026-11-12): the website screen of "Tasting menu or wine list" says wine list, not menu.
  webQ: 'Is this where your wine list is?', webLead: 'We filled in your website’s address. If your wine list has its own page, type its name after the last /, like /wines.',
  webLabel: 'Wine list web address', webEmpty: 'Please type the address of your wine list, like www.yourwinery.com/wines.',
  webQEmpty: 'Where is your wine list online?', webLeadEmpty: 'Type the address of the page your wine list is on.',
  socialQ: 'Instagram and Facebook', socialLead: 'Fill in the ones you have. Your page links to them.',
  socialNeed: 'Please type your Instagram or Facebook, or tap an answer under each one.',
  hoursSavedNow: '✓ Your hours are saved.', hoursSentNow: '✓ Your hours are sent.',
  // Your tasting room door
  doorQ: 'Help people find your tasting room', doorLead: 'On a big estate the map pin can land in the vines. One photo, taken at the tasting room door, walks visitors right to it.',
  mapFailQ: 'Send your tasting room door photo',
  doorPhotoQ: 'Take a photo of your tasting room door', doorPhotoLead: 'Stand outside so the door and your sign are in the picture. Your device will ask to share your location, so visitors get directions to this spot.',
  igLead: 'Type your Instagram name, like @yourwinery.',
  // Winery test 3 (2026-11-12): the upload, photo and Facebook screens of "Tasting menu or wine list" say wine list too.
  menuSent: '✓ Your wine list is sent.', upQ: 'Upload your wine list', upQSome: 'Your wine list', upLead: 'Pick the file your wine list is in. A file or photos both work.',
  upPick: 'Choose my wine list file', sendMenu: 'Send my wine list', camLead: 'Hold your device over the wine list so the whole page fits.', page: 'Wine list page {n}',
  menuSocialQ: 'Where is your wine list?', menuSocialLead: 'Paste the link to your Facebook or Instagram page or post with the wine list. Or type the page name and we’ll find it.',
  menuSocialNote: 'Our wine list is on our Facebook or Instagram page: “{name}”. Please find it and add it as our menu link.',
  savedMenuSocialName: 'We’ll find your wine list on that page and add it within a day.', igFromMenu: 'From your wine list answer: {x}. Tap Save if it’s right.',
};
fr.winery = {
  hiLead: 'Préparons la page de votre vignoble, une question à la fois. Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  timeLine: 'Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { hours: 'Heures et jours fériés', winery: 'Votre vignoble', tastings: 'Dégustations', visit: 'Réservations et groupes', photos: 'Photos', offer: 'Ce que vous offrez',
    story: 'Votre histoire et ce pour quoi vous êtes connus', experiences: 'Expériences', menu: 'Menu de dégustation ou carte des vins', social: 'Instagram et Facebook', door: 'La porte de votre salle de dégustation' },
  noLabels: { experiences: 'pas d’extras', social: 'pas sur Instagram ni Facebook' },
  stStoryKnown: 'Votre spécialité est en ligne; votre histoire le sera d’ici un jour', stVisitLink: 'sur votre page, nouveau lien de réservation d’ici un jour',
  picnicFromFood: 'Aire de pique-nique est cochée d’après votre réponse « Nourriture sur place ». Touchez-la si c’est faux.',
  photosLead: 'Votre salle de dégustation, votre vue, vos vignes ou vos vergers. Trois photos, c’est parfait.', photosNoMore: 'Non, suivant : ce que vous offrez',
  wkindQ: 'Quel genre de vignoble est-ce?', wkindLead: 'Choisissez celui que les visiteurs utiliseraient pour vous décrire.', wkindNeed: 'Touchez le genre de vignoble qui convient le mieux.',
  wkindSubs: { 'Estate winery': 'Votre propre vignoble et votre salle de dégustation', 'Boutique winery': 'Une petite équipe, souvent la famille', 'Tasting room in town': 'Une salle de dégustation loin des vignes',
    'Fruit or honey wines': 'Comme des vins de fruits, de l’hydromel ou du vin de miel', 'Winery and cidery': 'Vin et cidre faits sur place' },
  foodQ: 'Nourriture sur place?', foodLead: 'Choisissez le principal. Ajoutez le reste sous Expériences.', foods: { none: 'Aucune', snacks: 'Collations ou plateau de fromages', picnic: 'Aire de pique-nique', restaurant: 'Un restaurant ou un bistro' },
  ownPage: '{name} a sa propre page.', ownPageSub: 'Mettez ses heures et son menu à jour là-bas, avec son propre lien. Nous ne vous les demanderons pas deux fois.', ownPageLink: 'Voir sa page : {name}',
  rnameLabel: 'Nom du restaurant', rnameEx: 'Le Bistro du vignoble', rwhenLabel: 'Quand est-il ouvert? (facultatif)', rwhenEx: 'Du jeudi au lundi dès midi', rnameNeed: 'Écrivez le nom de votre restaurant, ou touchez une autre réponse.',
  feeQ: 'Combien coûte une dégustation par personne?', feeLead: 'Le prix paraît sur votre page et sur votre fiche tout de suite.',
  feeGuess: 'Votre fiche indique {x} maintenant, d’après votre site Web. Touchez un autre prix s’il a changé.', feeGuessVisit: 'Votre site Web indique {x}, alors nous l’avons choisi. Touchez un autre prix s’il a changé.', feeWaiting: 'Vous avez envoyé {x}. Nous le vérifions; il s’affichera d’ici un jour.',
  feeFree: 'Gratuite', feeOther: 'Autre', feeLabel: 'Prix en dollars', feeOver: 'Un prix de plus de {n} $ est vérifié d’abord et s’affiche d’ici un jour.',
  feeNeed: 'Touchez un prix, ou touchez Autre et écrivez-le, par exemple 18.',
  waivedQ: 'Est-elle gratuite à l’achat de vin?', waivedOpts: { yes: 'Oui, avec une bouteille', two: 'Avec 2 bouteilles ou plus', no: 'Non' },
  feeSavedLive: 'Votre prix de dégustation est sur votre page et votre fiche maintenant.', feeSavedDay: 'Nous vérifions d’abord les prix de plus de 75 $. Il s’affichera d’ici un jour.',
  feeCard: 'dégustations à {x} par personne', feeCardFree: 'dégustations gratuites',
  visitQ: 'Comment les visiteurs viennent-ils?', visitLead: 'Choisissez ce qui convient la plupart des jours.',
  visits: { walk_in: 'Sans réservation', recommended: 'Réservation conseillée', needed: 'Réservation obligatoire', appointment: 'Sur rendez-vous seulement' },
  visitSubs: { appointment: 'Votre fiche indique « Sur rendez-vous · appelez avant »' },
  bookLinkLabelWalkIn: 'Lien de réservation (facultatif, p. ex. pour les groupes)',
  bookLinkEx: 'la page de réservation de votre site', noBookLink: 'Nous ne prenons pas de réservations en ligne', bookLinkBad: 'Vérifiez le lien de réservation, par exemple votrevignoble.com/reserver.',
  groupsSizeQ: 'Groupes : à partir de combien de personnes doivent-ils réserver?', groupsSizeLead: 'Par exemple : « Groupes de 8 personnes ou plus : réservez à l’avance ».',
  busesQ: 'Autobus et limousines?', busesLead: 'Une réponse pour les deux. Vous n’acceptez que l’un des deux? Touchez « Réservez à l’avance » pour qu’on vous joigne d’abord.', buses: { welcome: 'Bienvenus', book: 'Réservez à l’avance', no: 'Pas pour le moment' },
  visitNeed: 'Touchez comment on vous visite, ou touchez Passer.', visitSavedLink: 'Vos réponses sont sur votre page maintenant. Nous vérifions d’abord un nouveau lien de réservation, en général d’ici un jour.',
  allYearAppt: 'En basse saison, nous ouvrons sur rendez-vous', allYearApptSub: 'Dégustations sans réservation une partie de l’année, sur rendez-vous le reste',
  apptQ: 'Quand accueillez-vous les visiteurs sans réservation?', apptLead: 'En dehors de ces dates, votre fiche indique « Sur rendez-vous · appelez avant ».',
  apptFrom: 'Sans réservation à partir du', apptTo: 'Sans réservation jusqu’au', apptSave: 'Enregistrer mes heures', apptNeed: 'Choisissez le premier et le dernier jour des dégustations sans réservation.',
  apptNow: 'Sans réservation du {a} au {b}, sur rendez-vous le reste de l’année ✓',
  needOpenDayAppt: 'Indiquez au moins un jour d’ouverture. Pas d’heures fixes? Touchez « Nous n’avons pas d’heures fixes » plus bas.',
  noSetHours: 'Nous n’avons pas d’heures fixes. Visites sur rendez-vous', noSetHoursNow: 'Pas d’heures fixes. Visites sur rendez-vous ✓',
  noSetHoursSaved: 'Vos anciennes heures de la semaine sont retirées de votre page. Elle indique « Sur rendez-vous · appelez avant ».',
  apptHoursGone: 'Sur rendez-vous seulement : vos anciennes heures de la semaine sont retirées de votre page, qui indique seulement « Sur rendez-vous · appelez avant ».',
  storyQ: 'Parlez de votre vignoble aux visiteurs', storyEx: 'Un vignoble familial sur le banc de Naramata. Nous cultivons du pinot noir et du chardonnay, et la terrasse donne sur le lac.',
  knownQ: 'Pour quoi êtes-vous reconnu?', knownLead: 'Une ligne, c’est parfait. Elle paraît en haut de « Planifiez votre visite ».', knownEx: 'Pinot noir et chardonnay de nos vignes',
  storyKnownSaved: 'Votre spécialité est sur votre page maintenant. Votre histoire s’affichera d’ici un jour.',
  expQ: 'Des expériences à réserver?', expLead: 'Jusqu’à deux, comme vin et fromage ou une visite du vignoble. Elles paraissent dans « Planifiez votre visite ».',
  expN: 'Expérience {n}', expNameLabel: 'Nom', expTextLabel: 'Détails (facultatif)', expQuick: ['Vin et fromage', 'Visite du vignoble', 'Paniers de pique-nique', 'Dégustation privée'],
  expEx1: '45 $ par personne, tous les jours à 13 h. Réservez à l’avance.', expEx2: 'Une promenade dans les vignes avec le vigneron, environ 1 heure.',
  expNone: 'Nous n’offrons pas d’extras', expNeed: 'Écrivez une expérience, ou touchez « Nous n’offrons pas d’extras ».', expNameNeed: 'Donnez un nom à chaque expérience, comme Vin et fromage.',
  menuQ: 'Comment devrions-nous ajouter votre menu de dégustation ou votre carte des vins?', menuLead: 'Choisissez le plus facile pour vous. C’est facultatif.', menuSentQ: 'Votre carte des vins est envoyée ✓', menuNewer: 'Vous voulez en envoyer une plus récente?',
  upload: 'Téléverser ma carte des vins (un fichier ou des photos)', snap: 'Photographier mon menu de dégustation', snapSub: 'Photographiez chaque page', web: 'Ma carte des vins est sur mon site Web',
  menuSocial: 'Ma carte des vins est sur Facebook ou Instagram', emailQ: 'Envoyez-nous votre carte des vins par courriel', emailLead: 'Envoyez une photo ou un fichier de votre menu de dégustation ou de votre carte des vins. Indiquez « {name} » dans l’objet.',
  mailSubject: 'Carte des vins de {name}', menuSentEmail: '✓ Vous avez dit que vous enverrez votre carte des vins par courriel.', menuNote: 'Envoyé depuis la configuration simple. Veuillez ajouter notre menu de dégustation ou notre carte des vins à notre page.',
  webQ: 'Votre carte des vins est-elle à cette adresse?', webLead: 'Nous avons inscrit l’adresse de votre site Web. Si votre carte des vins a sa propre page, tapez son nom après le dernier /, comme /vins.',
  webLabel: 'Adresse Web de la carte des vins', webEmpty: 'Écrivez l’adresse de votre carte des vins, comme www.votrevignoble.com/vins.',
  webQEmpty: 'Où est votre carte des vins en ligne?', webLeadEmpty: 'Tapez l’adresse de la page où se trouve votre carte des vins.',
  socialQ: 'Instagram et Facebook', socialLead: 'Remplissez ceux que vous avez. Votre page y mène.',
  socialNeed: 'Écrivez votre Instagram ou votre Facebook, ou touchez une réponse sous chacun.',
  hoursSavedNow: '✓ Vos heures sont enregistrées.', hoursSentNow: '✓ Vos heures sont envoyées.',
  doorQ: 'Aidez les gens à trouver votre salle de dégustation', doorLead: 'Sur un grand domaine, l’épingle peut tomber dans vos vignes ou vos vergers. Une photo, prise à la porte de la salle de dégustation, y mène les visiteurs directement.',
  mapFailQ: 'Envoyez la photo de la porte de votre salle de dégustation',
  doorPhotoQ: 'Prenez une photo de la porte de votre salle de dégustation', doorPhotoLead: 'Placez-vous dehors pour que la porte et votre enseigne soient dans la photo. Votre appareil vous demandera de partager votre position, pour que les visiteurs obtiennent l’itinéraire jusqu’ici.',
  igLead: 'Écrivez votre nom Instagram, comme @votrevignoble.',
  menuSent: '✓ Votre carte des vins est envoyée.', upQ: 'Téléversez votre carte des vins', upQSome: 'Votre carte des vins', upLead: 'Choisissez le fichier de votre carte des vins. Un fichier ou des photos, les deux fonctionnent.',
  upPick: 'Choisir le fichier de ma carte des vins', sendMenu: 'Envoyer ma carte des vins', camLead: 'Tenez votre appareil au-dessus de la carte des vins pour que toute la page soit visible.', page: 'Page {n} de la carte des vins',
  menuSocialQ: 'Où est votre carte des vins?', menuSocialLead: 'Collez le lien de votre page ou publication Facebook ou Instagram avec la carte des vins. Ou tapez le nom de la page et nous la trouverons.',
  menuSocialNote: 'Notre carte des vins est sur notre page Facebook ou Instagram : « {name} ». Merci de la trouver et de l’ajouter comme lien de notre menu.',
  savedMenuSocialName: 'Nous trouverons votre carte des vins sur cette page et l’ajouterons d’ici un jour.', igFromMenu: 'D’après votre réponse sur la carte des vins : {x}. Touchez Enregistrer si c’est bien ça.',
};

// Breweries (Dayton, 2026-11-12; drafts/brewery-portal-2026-11-12/SPEC-breweries.md, "Decided"): brewery words and the two
// brewery screens (Your taproom; Flights and to go), laid over the words above for a brewery's setup (server.js
// renderOwnerSetupPage). The pub screens it reuses (happy hour, weekly events, who's welcome, groups) carry their words
// here too, since a brewery doesn't get the pub's set. Restaurants, pubs, cafés and wineries never see these.
en.brewery = {
  hiLead: 'Let’s get your taproom’s page ready, one question at a time. About 10 to 20 minutes. You can stop any time and carry on later.',
  timeLine: 'About 10 to 20 minutes. You can stop any time and carry on later.',
  labels: { hours: 'Hours and holidays', taproom: 'Your taproom', flights: 'Flights and to go', happy: 'Happy hour', photos: 'Photos', offer: 'What you offer',
    story: 'Your story and Known for', music: 'Weekly events', groups: 'Groups and booking', social: 'Instagram and Facebook', door: 'Your taproom door', menu: 'Your menu or tap list' },
  // Brewery test 1 (2026-11-12): the menu step is for the menu or the tap list, never "your food menu" only.
  menuQ: 'How should we add your menu or tap list?', menuLead: 'Pick the easiest one for you. A photo of your chalkboard works too, as often as your taps change.',
  noLabels: { social: 'not on Instagram or Facebook', groups: 'no big groups', music: 'no weekly events', happy: 'no happy hour' },
  stStoryKnown: 'Known for on your page, story within a day', stGroupsLink: 'on your page, new booking link within a day',
  photosLead: 'Your taproom, your taps, your patio. Three photos is perfect.', photosNoMore: 'No, next: what you offer',
  // Your taproom
  tkindQ: 'What kind of place is it?', tkindLead: 'Pick the one that fits best.', tkindNeed: 'Please tap the kind of place that fits best.',
  tkindSubs: { Brewery: 'We brew here', Cidery: 'We make cider here', 'Taphouse or beer hall': 'We pour other brewers’ beer', Distillery: 'We make spirits here' },
  kindGuess: 'We picked “{kind}”. Tap another if it’s not right.',
  tfoodQ: 'Food here?', tfoodLead: 'Pick the main one.', tfoods: { kitchen: 'Our own kitchen', trucks: 'Food trucks', snacks: 'Snacks only', none: 'No food' },
  tfoodSubs: { trucks: 'We’ll show “Food trucks most days” or “on weekends” (truck names change too often). Summer only? Pick Snacks only and mention the trucks in your story.' },
  // Brewery test 2 (2026-11-13): when the trucks are here, the only food-truck detail.
  ttrucksQ: 'When are the trucks here?', ttrucks: { most_days: 'Most days', weekends: 'Weekends only' }, ttrucksNeed: 'Please tap Most days or Weekends only.',
  trucksGuess: 'Your page says weekends now, so we picked it.',
  foodGuess: 'We picked this from what’s on your page. Tap another if it’s changed.',
  outsideQ: 'Can people bring their own food?', outsideOpts: { yes: 'Yes', no: 'No' },
  tkitchenQ: 'Does your kitchen close before the bar?', tkitchenOpts: { same: 'No, food until we close', earlier: 'Yes, it closes earlier' }, tkitchenAt: 'Kitchen closes at',
  tkitchenNeed: 'Please pick the time your kitchen closes.', tfoodNeed: 'Please tap what food there is here.',
  taproomSaved: 'Your answers are on your page now.',
  // Flights and to go
  flightQ: 'What does a flight cost?', flightLead: 'It shows on your page and on your card right away.', flightLeadPick: 'It shows on your card as “{x}” right away.',
  flightGuess: 'Your card shows {x} now, from your website. Tap another price if it changed.', flightGuessVisit: 'Your page says {x} now, from your website, so we picked it. Tap another price if it changed.', flightWaiting: 'You sent {x}. We’re checking it; it will show within a day.',
  feeOther: 'Other', feeLabel: 'Price in dollars', feeOver: 'A price over ${n} is checked first and shows within a day.',
  noFlights: 'We don’t do flights', noFlightsSub: 'Your card shows no price',
  togoGuess: 'We ticked these from what’s on your page. Tap to change them.', dogGuess: 'We filled this in from what’s on your page. Change it if it’s not right.',
  eventsGuess: 'We filled this in from what’s on your page. Check the day and add the time.', eventsHint: 'Your page says: “{x}”',
  togoQ: 'What can people take home?', togoLead: 'Tap all that apply.', togo: { cans: 'Cans', bottles: 'Bottles', growler: 'Growler fills', crowler: 'Crowler fills', none: 'Nothing to go' },
  flightNeed: 'Please tap a price, or “We don’t do flights”.', togoNeed: 'Please tap what people can take home, or “Nothing to go”.', feeNeed: 'Please type the price in dollars, like 12.',
  flightSavedLive: 'Your flight price and to-go answer are on your page now.', flightSavedDay: 'Your to-go answer is on your page now. We check prices over $40 first; it’ll show within a day.',
  feeCard: 'From {x}', feeCardFree: 'Free flights',
  // Happy hour: as for pubs. The question itself is the shared one (en.happyQ), so a site's own wording of it applies to
  // breweries too (brewery test 1 on Whistler, 2026-11-15); the example fits a taproom.
  whatsOnEx: '$2 off pints',
  // What you offer, then who's welcome (the pub answer)
  offerLead: 'Visitors use these to find a taproom like yours.',
  minorsQ: 'Who’s welcome?', minorsLead: 'Families often check this before they come. Tell us your own rule.',
  minorsOpts: { adults: 'Adults only (19+)', minors_until: 'Minors welcome with an adult, until a set time', all_ages: 'All ages welcome' },
  minorsUntil: 'Minors welcome until', minorsNoteLabel: 'Anything else? (optional)', minorsNoteEx: 'Kids welcome inside until 9 PM; the patio is 19+.',
  minorsNeed: 'Please tap one of the three, so families know before they come.', saveThese: 'Save these', nextPlain: 'Next',
  minorsLive: 'It’s on your page now, and it decides your Kids welcome badge.',
  // Your story and Known for
  storyQ: 'Tell visitors about your taproom', storyEx: 'A small family brewery downtown. We brew in the back, pour 12 taps up front, and the patio gets the evening sun.',
  knownQ: 'What are you known for?', knownLead: 'One line is perfect. It shows at the top of “Plan your visit”.', knownEx: 'Hazy IPAs and a blackberry sour',
  storyKnownSaved: 'Your Known for line is on your page now. Your story will show within a day.',
  // Groups and booking
  groupsQ: 'Groups: from what size should they book ahead?', groupsLead: 'Tap a size. You can change the words.',
  groupsEx: 'Groups of 10 or more: please book ahead', // Brewery test 3 (2026-11-13): no final period in the editable line, so words added after it read on.
  groupsLine: 'Groups of {n} or more: please book ahead',
  // The size lines are presets, so the page shows them in its own language.
  quickGroups: ['Groups of 8 or more: please book ahead', 'Groups of 10 or more: please book ahead', 'Groups of 12 or more: please book ahead', 'Groups of 15 or more: please book ahead', 'Groups of 20 or more: please book ahead'], groupsLineLabel: 'Your Groups line', groupsNone: 'We can’t take big groups',
  groupsNeed: 'Please tap a size or type a line, or tap “We can’t take big groups”.',
  bookLinkLabel: 'Booking link (optional, e.g. for groups)', bookLinkEx: 'your website’s booking page', bookLinkBad: 'Please check the booking link, for example yourbusiness.com/book.',
  groupsNoLink: 'Please leave links out of the Groups line. Your booking link has its own box below.', bqOpens: 'Opens', bqCloses: 'Closes',
  quickDogsNoPatio: ['Dogs welcome inside', 'Dogs outside only', 'Water bowls at the door'],
  groupsSavedLink: 'Your Groups line is on your page now. We check a new booking link first, usually within a day.',
  // Instagram and Facebook on one screen, and the hours line on the holidays screen (as for cafés and wineries)
  socialQ: 'Instagram and Facebook', socialLead: 'Fill in the ones you have. Your page links to them.',
  socialNeed: 'Please type your Instagram or Facebook, or tap an answer under each one.',
  hoursSavedNow: '✓ Your hours are saved.', hoursSentNow: '✓ Your hours are sent.',
  // Brewery test 3 (2026-11-13): one example for every kind (a cidery isn't a brewery).
  igLead: 'Type your Instagram name, like @yourbusiness.',
  // Your taproom door
  doorQ: 'Where’s the taproom door?', doorLead: 'If your door is around the side or upstairs, a photo helps people find it. One photo, taken at the taproom door, walks visitors right to it.',
  // A cidery (the kind she picked): the orchard hint, where the map pin often lands in the wrong spot.
  doorLeadCidery: 'At an orchard or a big lot the map pin can land in the wrong spot. One photo, taken at the taproom door, walks visitors right to it.',
  mapFailQ: 'Send your taproom door photo',
  doorPhotoQ: 'Take a photo of your taproom door', doorPhotoLead: 'Stand outside so the door and your sign are in the picture. Your device will ask to share your location, so visitors get directions to this spot.',
};
fr.brewery = {
  // Brewery test 3 (2026-11-13): « votre salle de dégustation » or « votre microbrasserie », never a bare « votre salle ».
  hiLead: 'Préparons la page de votre microbrasserie, une question à la fois. Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  timeLine: 'Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { hours: 'Heures et jours fériés', taproom: 'Votre salle de dégustation', flights: 'Palettes et pour emporter', happy: '5 à 7', photos: 'Photos', offer: 'Ce que vous offrez',
    story: 'Votre histoire et ce pour quoi vous êtes reconnus', music: 'Événements de la semaine', groups: 'Groupes et réservations', social: 'Instagram et Facebook', door: 'La porte de votre salle de dégustation', menu: 'Votre menu ou liste des bières' },
  menuQ: 'Comment ajouter votre menu ou votre liste des bières?', menuLead: 'Choisissez le plus simple pour vous. Une photo de votre tableau fonctionne aussi, même si vos bières changent souvent.',
  noLabels: { social: 'pas sur Instagram ni Facebook', groups: 'pas de grands groupes', music: 'pas d’événements', happy: 'pas de 5 à 7' },
  stStoryKnown: 'Votre spécialité est en ligne; votre histoire le sera d’ici un jour', stGroupsLink: 'sur votre page, nouveau lien de réservation d’ici un jour',
  photosLead: 'Votre salle de dégustation, vos fûts, votre terrasse. Trois photos, c’est parfait.', photosNoMore: 'Non, suivant : ce que vous offrez',
  tkindQ: 'Quel genre d’endroit est-ce?', tkindLead: 'Choisissez celui qui convient le mieux.', tkindNeed: 'Touchez le genre d’endroit qui convient le mieux.',
  tkindSubs: { Brewery: 'Nous brassons ici', Cidery: 'Nous faisons du cidre ici', 'Taphouse or beer hall': 'Nous servons la bière d’autres brasseurs', Distillery: 'Nous distillons ici' },
  kindGuess: 'Nous avons choisi « {kind} ». Touchez-en un autre s’il ne convient pas.',
  tfoodQ: 'Nourriture sur place?', tfoodLead: 'Choisissez le principal.', tfoods: { kitchen: 'Notre cuisine', trucks: 'Camions-restaurants', snacks: 'Collations seulement', none: 'Pas de nourriture' },
  tfoodSubs: { trucks: 'Nous indiquerons « Camions-restaurants la plupart des jours » ou « la fin de semaine » (les camions changent trop souvent). L’été seulement? Choisissez Collations seulement et parlez des camions dans votre histoire.' },
  ttrucksQ: 'Quand les camions sont-ils là?', ttrucks: { most_days: 'La plupart des jours', weekends: 'La fin de semaine seulement' }, ttrucksNeed: 'Touchez La plupart des jours ou La fin de semaine seulement.',
  trucksGuess: 'Votre page indique la fin de semaine, alors nous l’avons choisi.',
  foodGuess: 'Nous l’avons choisi d’après ce qui est sur votre page. Touchez-en un autre si ça a changé.',
  outsideQ: 'Peut-on apporter sa propre nourriture?', outsideOpts: { yes: 'Oui', no: 'Non' },
  tkitchenQ: 'Votre cuisine ferme-t-elle avant le bar?', tkitchenOpts: { same: 'Non, on sert à manger jusqu’à la fermeture', earlier: 'Oui, elle ferme plus tôt' }, tkitchenAt: 'La cuisine ferme à',
  tkitchenNeed: 'Choisissez l’heure de fermeture de votre cuisine.', tfoodNeed: 'Touchez la nourriture offerte ici.',
  taproomSaved: 'Vos réponses sont sur votre page maintenant.',
  flightQ: 'Combien coûte une palette de dégustation?', flightLead: 'Le prix paraît sur votre page et sur votre fiche tout de suite.', flightLeadPick: 'Votre fiche indique « {x} » tout de suite.',
  flightGuess: 'Votre fiche indique {x} maintenant, d’après votre site Web. Touchez un autre prix s’il a changé.', flightGuessVisit: 'Votre page indique {x} maintenant, d’après votre site Web, alors nous l’avons choisi. Touchez un autre prix s’il a changé.', flightWaiting: 'Vous avez envoyé {x}. Nous le vérifions; il s’affichera d’ici un jour.',
  feeOther: 'Autre', feeLabel: 'Prix en dollars', feeOver: 'Un prix de plus de {n} $ est vérifié d’abord et s’affiche d’ici un jour.',
  noFlights: 'Nous n’offrons pas de palettes', noFlightsSub: 'Votre fiche n’affiche aucun prix',
  togoGuess: 'Nous les avons cochés d’après ce qui est sur votre page. Touchez pour les changer.', dogGuess: 'Nous l’avons rempli d’après ce qui est sur votre page. Changez-le s’il ne convient pas.',
  eventsGuess: 'Nous l’avons rempli d’après ce qui est sur votre page. Vérifiez le jour et ajoutez l’heure.', eventsHint: 'Votre page indique : « {x} »',
  togoQ: 'Qu’est-ce qu’on peut rapporter?', togoLead: 'Touchez tout ce qui s’applique.', togo: { cans: 'Canettes', bottles: 'Bouteilles', growler: 'Remplissage de cruchons (growlers)', crowler: 'Remplissage de canettes géantes (crowlers)', none: 'Rien à emporter' },
  flightNeed: 'Touchez un prix, ou « Nous n’offrons pas de palettes ».', togoNeed: 'Touchez ce qu’on peut rapporter, ou « Rien à emporter ».', feeNeed: 'Écrivez le prix en dollars, par exemple 12.',
  flightSavedLive: 'Votre prix de palette et votre réponse pour emporter sont sur votre page maintenant.', flightSavedDay: 'Votre réponse pour emporter est sur votre page maintenant. Nous vérifions d’abord les prix de plus de 40 $; il s’affichera d’ici un jour.',
  feeCard: 'À partir de {x}', feeCardFree: 'Palettes gratuites',
  happyYes: 'Oui', whatsOnEx: '2 $ de rabais sur les pintes',
  offerLead: 'Les visiteurs s’en servent pour trouver un endroit comme le vôtre.',
  minorsQ: 'Qui est le bienvenu?', minorsLead: 'Les familles vérifient souvent avant de venir. Dites-nous votre propre règle.',
  minorsOpts: { adults: 'Adultes seulement (19 ans et plus)', minors_until: 'Mineurs bienvenus avec un adulte, jusqu’à une heure donnée', all_ages: 'Tous les âges sont bienvenus' },
  minorsUntil: 'Mineurs bienvenus jusqu’à', minorsNoteLabel: 'Autre chose? (facultatif)', minorsNoteEx: 'Enfants bienvenus à l’intérieur jusqu’à 21 h; terrasse 19 ans et plus.',
  minorsNeed: 'Touchez l’une des trois réponses, pour que les familles le sachent avant de venir.', saveThese: 'Enregistrer', nextPlain: 'Suivant',
  minorsLive: 'C’est sur votre page maintenant, et cela décide de votre mention Enfants bienvenus.',
  storyQ: 'Parlez de votre microbrasserie aux visiteurs', storyEx: 'Une petite microbrasserie familiale au centre-ville. Nous brassons à l’arrière, servons 12 bières en fût à l’avant, et la terrasse a le soleil du soir.',
  knownQ: 'Pour quoi êtes-vous reconnus?', knownLead: 'Une ligne, c’est parfait. Elle paraît en haut de « Planifiez votre visite ».', knownEx: 'Des IPA troubles et une sure aux mûres',
  storyKnownSaved: 'Votre spécialité est sur votre page maintenant. Votre histoire s’affichera d’ici un jour.',
  groupsQ: 'Groupes : à partir de combien de personnes doivent-ils réserver?', groupsLead: 'Touchez une taille. Vous pouvez changer les mots.',
  groupsEx: 'Groupes de 10 personnes ou plus : réservez à l’avance', groupsLine: 'Groupes de {n} personnes ou plus : réservez à l’avance',
  quickGroups: ['Groupes de 8 personnes ou plus : réservez à l’avance', 'Groupes de 10 personnes ou plus : réservez à l’avance', 'Groupes de 12 personnes ou plus : réservez à l’avance', 'Groupes de 15 personnes ou plus : réservez à l’avance', 'Groupes de 20 personnes ou plus : réservez à l’avance'], groupsLineLabel: 'Votre ligne Groupes', groupsNone: 'Nous ne pouvons pas accueillir de grands groupes',
  groupsNeed: 'Touchez une taille ou écrivez une ligne, ou touchez « Nous ne pouvons pas accueillir de grands groupes ».',
  bookLinkLabel: 'Lien de réservation (facultatif, p. ex. pour les groupes)', bookLinkEx: 'la page de réservation de votre site', bookLinkBad: 'Vérifiez le lien de réservation, par exemple votrecommerce.com/reserver.',
  groupsNoLink: 'Gardez les liens hors de la ligne Groupes. Votre lien de réservation a sa propre case plus bas.', bqOpens: 'Ouvre', bqCloses: 'Ferme',
  quickDogsNoPatio: ['Chiens bienvenus à l’intérieur', 'Chiens à l’extérieur seulement', 'Bols d’eau à l’entrée'],
  groupsSavedLink: 'Votre ligne Groupes est sur votre page maintenant. Nous vérifions d’abord un nouveau lien de réservation, en général d’ici un jour.',
  socialQ: 'Instagram et Facebook', socialLead: 'Remplissez ceux que vous avez. Votre page y mène.',
  socialNeed: 'Écrivez votre Instagram ou votre Facebook, ou touchez une réponse sous chacun.',
  hoursSavedNow: '✓ Vos heures sont enregistrées.', hoursSentNow: '✓ Vos heures sont envoyées.',
  igLead: 'Écrivez votre nom Instagram, comme @votrecommerce.',
  doorQ: 'Où est la porte de votre salle de dégustation?', doorLead: 'Si votre porte est sur le côté ou à l’étage, une photo aide les gens à la trouver. Une photo, prise à la porte de la salle de dégustation, y mène les visiteurs directement.',
  doorLeadCidery: 'Dans un verger ou un grand terrain, l’épingle peut tomber au mauvais endroit. Une photo, prise à la porte de la salle de dégustation, y mène les visiteurs directement.',
  // « sur place », not « à votre salle de dégustation ».
  doorHere: 'Êtes-vous sur place en ce moment?',
  mapFailQ: 'Envoyez la photo de la porte de votre salle de dégustation',
  doorPhotoQ: 'Prenez une photo de la porte de votre salle de dégustation', doorPhotoLead: 'Placez-vous dehors pour que la porte et votre enseigne soient dans la photo. Votre appareil vous demandera de partager votre position, pour que les visiteurs obtiennent l’itinéraire jusqu’ici.',
};

// Brewery test 3 (2026-11-13, a French orchard cidery): the brewery words above are beer words. A cidery reads cider
// words (kindCidery), and a distillery or a place that hasn't picked its kind yet reads neutral ones (kindNeutral); the
// setup page lays the one for the kind picked over the brewery words (owner-setup-client.js kindWords). A brewery and a
// taphouse keep the beer words.
en.brewery.kindCidery = {
  whatsOnEx: '$6 ciders and half-price snacks',
  hiLead: 'Let’s get your cidery’s page ready, one question at a time. About 10 to 20 minutes. You can stop any time and carry on later.',
  labels: { taproom: 'Your tasting room', door: 'Your tasting room door', menu: 'Your menu or cider list' },
  menuQ: 'How should we add your menu or cider list?', menuLead: 'Pick the easiest one for you. A photo of your chalkboard works too, as often as your ciders change.',
  photosLead: 'Your orchard, your tasting room, your patio. Three photos is perfect.', offerLead: 'Visitors use these to find a cidery like yours.',
  storyQ: 'Tell visitors about your cidery', storyEx: 'A family orchard cidery. We press our own apples, pour in the tasting room, and the patio looks over the trees.',
  knownEx: 'Dry ciders from heritage apples',
  doorQ: 'Where’s the tasting room door?', doorHere: 'Are you at the cidery right now?', mapFailQ: 'Send your tasting room door photo', doorPhotoQ: 'Take a photo of your tasting room door',
};
en.brewery.kindNeutral = {
  hiLead: 'Let’s get your tasting room’s page ready, one question at a time. About 10 to 20 minutes. You can stop any time and carry on later.',
  labels: { taproom: 'Your tasting room', door: 'Your tasting room door', menu: 'Your menu or drinks list' },
  menuQ: 'How should we add your menu or drinks list?', menuLead: 'Pick the easiest one for you. A photo of your chalkboard works too, as often as your drinks change.',
  photosLead: 'Your tasting room, your bar, your patio. Three photos is perfect.', offerLead: 'Visitors use these to find a place like yours.',
  storyQ: 'Tell visitors about your place', storyEx: 'A small family business. We make everything here, pour it in the tasting room, and the patio gets the evening sun.',
  knownEx: 'Small batches made right here',
  doorQ: 'Where’s the tasting room door?', doorHere: 'Are you there right now?', mapFailQ: 'Send your tasting room door photo', doorPhotoQ: 'Take a photo of your tasting room door',
};
fr.brewery.kindCidery = {
  whatsOnEx: 'Cidres à 6 $ et collations à moitié prix',
  hiLead: 'Préparons la page de votre cidrerie, une question à la fois. Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  menuQ: 'Comment ajouter votre menu ou votre liste des cidres?', menuLead: 'Choisissez le plus simple pour vous. Une photo de votre tableau fonctionne aussi, même si vos cidres changent souvent.',
  photosLead: 'Votre verger, votre salle de dégustation, votre terrasse. Trois photos, c’est parfait.', offerLead: 'Les visiteurs s’en servent pour trouver une cidrerie comme la vôtre.',
  storyQ: 'Parlez de votre cidrerie aux visiteurs', storyEx: 'Une cidrerie familiale dans notre verger. Nous pressons nos propres pommes, servons à la salle de dégustation, et la terrasse donne sur les arbres.',
  knownEx: 'Des cidres secs de pommes anciennes',
  labels: { taproom: 'Votre salle de dégustation', door: 'La porte de votre salle de dégustation', menu: 'Votre menu ou liste des cidres' },
  doorQ: fr.brewery.doorQ, doorHere: fr.brewery.doorHere, mapFailQ: fr.brewery.mapFailQ, doorPhotoQ: fr.brewery.doorPhotoQ,
};
fr.brewery.kindNeutral = {
  hiLead: 'Préparons la page de votre salle de dégustation, une question à la fois. Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  menuQ: 'Comment ajouter votre menu ou votre liste des boissons?', menuLead: 'Choisissez le plus simple pour vous. Une photo de votre tableau fonctionne aussi, même si vos produits changent souvent.',
  photosLead: 'Votre salle de dégustation, votre bar, votre terrasse. Trois photos, c’est parfait.', offerLead: 'Les visiteurs s’en servent pour trouver un endroit comme le vôtre.',
  storyQ: 'Parlez de votre entreprise aux visiteurs', storyEx: 'Une petite entreprise familiale. Nous produisons tout sur place, servons à la salle de dégustation, et la terrasse a le soleil du soir.',
  knownEx: 'De petites cuvées faites sur place',
  labels: { taproom: 'Votre salle de dégustation', door: 'La porte de votre salle de dégustation', menu: 'Votre menu ou liste des boissons' },
  doorQ: fr.brewery.doorQ, doorHere: fr.brewery.doorHere, mapFailQ: fr.brewery.mapFailQ, doorPhotoQ: fr.brewery.doorPhotoQ,
};

// Distilleries (Dayton, 2026-11-13; drafts/distillery-portal-2026-11-13/SPEC-distilleries.md, "Decided"): the brewery
// screens with spirits words, laid over the brewery words for a distillery's setup only (owner-setup-client.js kindWords;
// a brewery whose kind is Distillery, like The Dubh Glas, keeps the neutral words). Tasting room, not taproom; tastings,
// not flights; bottles to go; the optional events screen is "Tours, classes and events". The winery's "By appointment"
// choices on Hours (Decided 5) are reused word for word.
const APPT_KEYS = ['allYearAppt', 'allYearApptSub', 'apptQ', 'apptLead', 'apptFrom', 'apptTo', 'apptSave', 'apptNeed', 'apptNow', 'needOpenDayAppt', 'noSetHours', 'noSetHoursNow', 'noSetHoursSaved'];
en.brewery.kindDistillery = {
  // Distillery test 3 (2026-11-13): a cocktail-bar happy hour example, not pints.
  whatsOnEx: '$8 cocktails and half-price small plates',
  hiLead: 'Let’s get your distillery’s page ready, one question at a time. About 10 to 20 minutes. You can stop any time and carry on later.',
  labels: { taproom: 'Food here', flights: 'Tastings and bottles', music: 'Tours, classes and events', door: 'Your tasting room door', menu: 'Your menu or cocktail list' },
  noLabels: { music: 'no tours, classes or events' },
  menuQ: 'How should we add your menu or cocktail list?', menuLead: 'Pick the easiest one for you. A photo of your menu or chalkboard works too, even if it changes often.',
  photosLead: 'Your tasting room, your still, your bottles. Three photos is perfect.', offerLead: 'Visitors use these to find a distillery like yours.',
  storyQ: 'Tell visitors about your distillery', storyEx: 'A small family distillery. We distill in the back, pour tastings up front, and the patio gets the evening sun.',
  knownEx: 'Small-batch gin with Okanagan botanicals',
  // Tastings and bottles
  flightQ: 'What does a tasting cost?', noFlights: 'We don’t do tastings', noFlightsSub: 'Your card shows no price',
  // The card says "Free tasting" (the shared free label), so the lead names it the same way.
  feeFree: 'Free tastings', feeCardFree: 'Free tasting',
  togo: { cans: 'Canned or bottled cocktails', bottles: 'Bottles', none: 'Nothing to go' },
  flightNeed: 'Please tap a price, “Free tastings” or “We don’t do tastings”.',
  flightSavedLive: 'Your tasting price and to-go answer are on your page now.',
  flightGuess: 'Your card shows {x} now, from your website. Tap another price if it changed.', flightGuessVisit: 'Your page says {x} now, from your website, so we picked it. Tap another price if it changed.',
  minorsNoteEx: 'Kids welcome in the tasting room until 6 PM; the cocktail bar is 19+.',
  // Tours, classes and events (the weekly events screen, same storage)
  musicQ: 'Any tours, classes or events?', musicLead: 'Like a distillery tour, a cocktail or whisky class, live music or trivia.',
  musicTypeQ: 'Your tours, classes and events', eventEx: 'Whisky class',
  // Distillery test 1 (2026-11-13): a distillery tour and a class are the first chips; how often is on the edit page.
  kinds: { tour: 'Distillery tour', class: 'Class' },
  eventsGuess: 'We filled this in from what’s on your page. Check the day and time.',
  // The winery's "free with a bottle" question, on Tastings and bottles.
  waivedQ: 'Is a tasting free if people buy a bottle?', waivedOpts: { yes: 'Yes, with a bottle', two: 'With 2 or more bottles', no: 'No' },
  doorQ: 'Where’s the tasting room door?', doorHere: 'Are you at the distillery right now?', mapFailQ: 'Send your tasting room door photo', doorPhotoQ: 'Take a photo of your tasting room door',
  doorLead: 'If your door is around the side or upstairs, a photo helps people find it. One photo, taken at the tasting room door, walks visitors right to it.',
};
fr.brewery.kindDistillery = {
  whatsOnEx: 'Cocktails à 8 $ et petites assiettes à moitié prix',
  hiLead: 'Préparons la page de votre distillerie, une question à la fois. Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { taproom: 'Nourriture sur place', flights: 'Dégustations et bouteilles', music: 'Visites, ateliers et événements', door: 'La porte de votre salle de dégustation', menu: 'Votre menu ou carte des cocktails' },
  noLabels: { music: 'pas de visites, d’ateliers ni d’événements' },
  menuQ: 'Comment ajouter votre menu ou votre carte des cocktails?', menuLead: 'Choisissez le plus simple pour vous. Une photo de votre carte ou de votre tableau fonctionne aussi, même si elle change souvent.',
  photosLead: 'Votre salle de dégustation, votre alambic, vos bouteilles. Trois photos, c’est parfait.', offerLead: 'Les visiteurs s’en servent pour trouver une distillerie comme la vôtre.',
  storyQ: 'Parlez de votre distillerie aux visiteurs', storyEx: 'Une petite distillerie familiale. Nous distillons à l’arrière, servons les dégustations à l’avant, et la terrasse a le soleil du soir.',
  knownEx: 'Du gin en petits lots aux plantes de l’Okanagan',
  flightQ: 'Combien coûte une dégustation?', noFlights: 'Nous n’offrons pas de dégustations', noFlightsSub: 'Votre fiche n’affiche aucun prix',
  feeFree: 'Dégustations gratuites', feeCardFree: 'Dégustation gratuite',
  togo: { cans: 'Cocktails en canette ou en bouteille', bottles: 'Bouteilles', none: 'Rien à emporter' },
  flightNeed: 'Touchez un prix, « Dégustations gratuites » ou « Nous n’offrons pas de dégustations ».',
  flightSavedLive: 'Votre prix de dégustation et votre réponse pour emporter sont sur votre page maintenant.',
  flightGuess: 'Votre fiche indique {x} maintenant, d’après votre site Web. Touchez un autre prix s’il a changé.', flightGuessVisit: 'Votre page indique {x} maintenant, d’après votre site Web, alors nous l’avons choisi. Touchez un autre prix s’il a changé.',
  minorsNoteEx: 'Enfants bienvenus dans la salle de dégustation jusqu’à 18 h; le bar à cocktails est réservé aux 19 ans et plus.',
  musicQ: 'Des visites, des ateliers ou des événements?', musicLead: 'Comme une visite de la distillerie, un atelier de cocktails ou de whisky, ou de la musique en direct.',
  musicTypeQ: 'Vos visites, ateliers et événements', eventEx: 'Atelier whisky',
  kinds: { tour: 'Visite de la distillerie', class: 'Atelier' },
  eventsGuess: 'Nous l’avons rempli d’après ce qui est sur votre page. Vérifiez le jour et l’heure.',
  waivedQ: 'La dégustation est-elle gratuite à l’achat d’une bouteille?', waivedOpts: { yes: 'Oui, avec une bouteille', two: 'Avec 2 bouteilles ou plus', no: 'Non' },
  doorQ: fr.brewery.doorQ, doorHere: 'Êtes-vous à la distillerie en ce moment?', mapFailQ: fr.brewery.mapFailQ, doorPhotoQ: fr.brewery.doorPhotoQ,
  doorLead: fr.brewery.doorLead,
};
for (const k of APPT_KEYS) { en.brewery.kindDistillery[k] = en.winery[k]; fr.brewery.kindDistillery[k] = fr.winery[k]; }

// Cocktail lounges (Dayton, 2026-11-13; drafts/cocktail-portal-2026-11-13/SPEC-cocktail-lounges.md, "Decided"): the pub
// screens with lounge words ("your bar", never pub, taproom or beer words), laid over the pub words for a cocktail lounge's
// setup (server.js renderOwnerSetupPage). Folded like breweries: holidays end the Hours step, Instagram and Facebook are one
// screen, and Groups and booking is one screen with the booking box always shown. The cocktail price reuses the café
// "Price per person" screen ('spend') with quick buttons. Pubs never see these.
en.pub.cocktail = {
  hiLead: 'Let’s get your bar’s page ready, one question at a time. About 10 to 20 minutes. You can stop any time and carry on later.',
  timeLine: 'About 10 to 20 minutes. You can stop any time and carry on later.',
  labels: { hours: 'Hours and holidays', happy: 'Happy hour', cuisine: 'Your food', menu: 'Menu or cocktail list', spend: 'Cocktail price', photos: 'Photos', offer: 'What you offer',
    music: 'Live music, DJs and events', story: 'Your story and Known for', groups: 'Groups and booking', social: 'Instagram and Facebook', door: 'Your front door' },
  noLabels: { social: 'not on Instagram or Facebook', groups: 'no big groups', music: 'no live music, DJs or events', happy: 'no happy hour', spend: 'no cocktails', cuisine: 'no food' },
  stStoryKnown: 'Known for on your page, story within a day', stGroupsLink: 'on your page, new booking link within a day',
  // Happy hour (the pub screen) with a cocktail-bar example.
  whatsOnEx: '$8 cocktails and half-price small plates', happyEx: 'Tue–Fri 4–6 PM, $8 cocktails. Sun 9 PM to close, half-price small plates.',
  // Kitchen close (the pub question, in the Hours step) and the kind of place (never asked of a lounge).
  kitchenLead: 'Lots of bars stop serving food before last call. Visitors want to know before they come in hungry.', placeQ: 'What kind of bar is it?',
  // Your food (the pub food picker, no Pub Fare to start)
  cuisineQ: 'Your food', cuisineLead: 'Small plates, tapas, bar snacks… Pick up to 3.', cuisineLeadEmpty: 'Small plates, tapas, bar snacks… Pick up to 3.', cuisineNext: 'Save my food',
  noFood: 'We don’t serve food', savedCuisine: 'Your food is on your page now.',
  // Menu or cocktail list
  menuQ: 'How should we add your menu or cocktail list?', menuLead: 'Pick the easiest one for you. A photo of your cocktail list works too, even if it changes often.',
  // Cocktail price (the café "Price per person" screen, Decided 2)
  cpriceQ: 'About how much is a cocktail?', cpriceLead: 'It shows on your card and in Build My Trip right away.', cpriceLeadPick: 'It shows on your card as “{x}” right away.',
  cpriceGuess: 'Your page says about {x} now, so we picked it. Tap another price if it changed.', cpriceWaiting: 'You sent {x}. We’re checking it; it will show within a day.',
  cpriceNone: 'We don’t serve cocktails', cpriceNoneSub: 'Your card shows no price', cpriceNeed: 'Please tap a price.',
  cpriceSavedLive: 'Your cocktail price is on your card now.', cpriceSavedDay: 'We check prices over $40 first; it’ll show within a day.', cpriceSavedNone: 'Your card shows no price.',
  feeOther: 'Other', feeLabel: 'Price in dollars', feeOver: 'A price over ${n} is checked first and shows within a day.', feeNeed: 'Please type the price in dollars, like 16.', feeCard: 'From {x}',
  // Photos and What you offer
  photosLead: 'Your bar, your cocktails, the room or patio. Three photos is perfect.', photosNoMore: 'No, next: what you offer',
  offerLead: 'Visitors use these to find a bar like yours.',
  minorsNoteEx: 'Kids welcome for dinner until 8 PM; the bar is 19+.',
  minorsLive: 'It’s on your page now, and it decides your Kids welcome badge.',
  minorsGuess: 'Your page says 19+, so we picked Adults only. Tap another answer if that’s not right.',
  // Live music, DJs and events (the weekly events screen, same storage)
  musicQ: 'Any live music, DJs or events?', musicLead: 'Like live music, a DJ, trivia or comedy.', musicTypeQ: 'Your live music, DJs and events', eventEx: 'Friday DJ night',
  // Your story and Known for
  storyQ: 'Tell visitors about your bar', storyEx: 'A hidden cocktail bar downtown. Seasonal cocktails, small plates, and a DJ on Fridays.',
  knownQ: 'What are you known for?', knownLead: 'One line is perfect. It shows at the top of “Plan your visit”.', knownEx: 'Smoked old fashioned and a door down the alley',
  storyKnownSaved: 'Your Known for line is on your page now. Your story will show within a day.',
  // Groups and booking (one screen; the booking box always shows)
  groupsQ: 'Groups: from what size should they book ahead?', groupsLead: 'Tap a size, or a quick answer. You can change the words.',
  groupsEx: 'Private room for 20', groupsLine: 'Groups of {n} or more: please book ahead',
  quickGroups: ['Groups of 8 or more: please book ahead', 'Groups of 10 or more: please book ahead', 'Groups of 12 or more: please book ahead', 'Groups of 15 or more: please book ahead', 'Groups of 20 or more: please book ahead'],
  // Quick answers: "Private room", "Buyouts", "Call ahead for 8 or more" (Groups) and walk-ins or booking (Reservations).
  quick: Object.assign({}, en.pub.quick, { groups: ['Private room', 'Buyouts', 'Call ahead for 8 or more'], reservations: ['Walk-ins only', 'Walk-ins welcome', 'Booking recommended', 'Please book ahead'] }),
  groupsLineLabel: 'Your Groups line', groupsNone: 'We can’t take big groups',
  groupsNeed: 'Please tap a size, a booking answer or type a line, or tap “We can’t take big groups”.',
  bookQ2: 'Do people need to book a table?', bookLineLabel: 'Your Reservations line',
  bookLinkLabel: 'Booking link (optional)', bookLinkEx: 'your OpenTable, Resy or website booking page', bookLinkBad: 'Please check the booking link, for example yourbusiness.com/book.',
  groupsNoLink: 'Please leave links out of the Groups line. Your booking link has its own box below.',
  groupsSavedLink: 'Your answers are on your page now. We check a new booking link first, usually within a day.',
  // Instagram and Facebook on one screen, and the hours line on the holidays screen
  socialQ: 'Instagram and Facebook', socialLead: 'Fill in the ones you have. Your page links to them.',
  socialNeed: 'Please type your Instagram or Facebook, or tap an answer under each one.',
  hoursSavedNow: '✓ Your hours are saved.', hoursSentNow: '✓ Your hours are sent.',
  igLead: 'Type your Instagram name, like @yourbar.', knownLabel: 'Known for',
  // Your front door
  doorQ: 'Where’s your front door?', doorLead: 'Down an alley or upstairs? One photo, taken at your door, walks visitors right to it.',
  doorPhotoLead: 'Stand outside so the door (even if it isn’t marked) is in the picture. Your device will ask to share your location, so visitors get directions to this spot.',
  kinds: { dj: 'DJ', live_music: 'Live music', trivia: 'Trivia', comedy: 'Comedy' },
};
fr.pub.cocktail = {
  hiLead: 'Préparons la page de votre bar, une question à la fois. Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  timeLine: 'Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { hours: 'Heures et jours fériés', happy: '5 à 7', cuisine: 'Votre nourriture', menu: 'Menu ou carte des cocktails', spend: 'Prix d’un cocktail', photos: 'Photos', offer: 'Ce que vous offrez',
    music: 'Musique, DJ et événements', story: 'Votre histoire et ce pour quoi vous êtes reconnus', groups: 'Groupes et réservations', social: 'Instagram et Facebook', door: 'Votre porte d’entrée' },
  noLabels: { social: 'pas sur Instagram ni Facebook', groups: 'pas de grands groupes', music: 'ni musique, ni DJ, ni événements', happy: 'pas de 5 à 7', spend: 'pas de cocktails', cuisine: 'pas de nourriture' },
  stStoryKnown: 'Votre spécialité est en ligne; votre histoire le sera d’ici un jour', stGroupsLink: 'sur votre page, nouveau lien de réservation d’ici un jour',
  whatsOnEx: 'Cocktails à 8 $ et petites assiettes à moitié prix', happyEx: 'Mar.–ven. 16 h–18 h, cocktails à 8 $. Dim. 21 h à la fermeture, petites assiettes à moitié prix.',
  kitchenLead: 'Bien des bars cessent de servir à manger avant le dernier service. Les visiteurs veulent le savoir avant d’arriver affamés.', placeQ: 'Quel genre de bar est-ce?',
  cuisineQ: 'Votre nourriture', cuisineLead: 'Petites assiettes, tapas, bouchées… Choisissez-en jusqu’à 3.', cuisineLeadEmpty: 'Petites assiettes, tapas, bouchées… Choisissez-en jusqu’à 3.', cuisineNext: 'Enregistrer ma nourriture',
  noFood: 'Nous ne servons pas de nourriture', savedCuisine: 'Votre nourriture est sur votre page maintenant.',
  menuQ: 'Comment ajouter votre menu ou votre carte des cocktails?', menuLead: 'Choisissez le plus simple pour vous. Une photo de votre carte des cocktails fonctionne aussi, même si elle change souvent.',
  cpriceQ: 'Combien coûte un cocktail environ?', cpriceLead: 'Il s’affiche sur votre fiche et dans Planifier mon voyage tout de suite.', cpriceLeadPick: 'Il s’affiche sur votre fiche comme « {x} » tout de suite.',
  cpriceGuess: 'Votre page indique environ {x} maintenant, alors nous l’avons choisi. Touchez un autre prix s’il a changé.', cpriceWaiting: 'Vous avez envoyé {x}. Nous le vérifions; il s’affichera d’ici un jour.',
  cpriceNone: 'Nous ne servons pas de cocktails', cpriceNoneSub: 'Votre fiche n’affiche aucun prix', cpriceNeed: 'Touchez un prix.',
  cpriceSavedLive: 'Le prix de vos cocktails est sur votre fiche maintenant.', cpriceSavedDay: 'Nous vérifions d’abord les prix de plus de 40 $; il s’affichera d’ici un jour.', cpriceSavedNone: 'Votre fiche n’affiche aucun prix.',
  feeOther: 'Autre', feeLabel: 'Prix en dollars', feeOver: 'Un prix de plus de {n} $ est vérifié d’abord et s’affiche d’ici un jour.', feeNeed: 'Écrivez le prix en dollars, comme 16.', feeCard: 'À partir de {x}',
  photosLead: 'Votre bar, vos cocktails, la salle ou la terrasse. Trois photos, c’est parfait.', photosNoMore: 'Non, suivant : ce que vous offrez',
  offerLead: 'Les visiteurs s’en servent pour trouver un bar comme le vôtre.',
  minorsNoteEx: 'Enfants bienvenus pour le souper jusqu’à 20 h; le bar est réservé aux 19 ans et plus.',
  minorsLive: 'C’est sur votre page maintenant, et cela décide de votre badge Enfants bienvenus.',
  minorsGuess: 'Votre page indique 19 ans et plus, alors nous avons choisi Adultes seulement. Touchez une autre réponse si ce n’est pas juste.',
  musicQ: 'De la musique, des DJ ou des événements?', musicLead: 'Comme de la musique en direct, un DJ, un quiz ou de l’humour.', musicTypeQ: 'Votre musique, vos DJ et vos événements', eventEx: 'Soirée DJ du vendredi',
  storyQ: 'Parlez de votre bar aux visiteurs', storyEx: 'Un bar à cocktails caché au centre-ville. Cocktails de saison, petites assiettes et un DJ le vendredi.',
  knownQ: 'Pour quoi êtes-vous reconnus?', knownLead: 'Une ligne, c’est parfait. Elle s’affiche en haut de « Planifier la visite ».', knownEx: 'Le old fashioned fumé et la porte au fond de la ruelle',
  storyKnownSaved: 'Votre spécialité est sur votre page maintenant. Votre histoire s’affichera d’ici un jour.',
  groupsQ: 'Groupes : à partir de combien faut-il réserver?', groupsLead: 'Touchez une taille, ou une réponse rapide. Vous pouvez changer les mots.',
  groupsEx: 'Salle privée pour 20', groupsLine: 'Groupes de {n} ou plus : veuillez réserver',
  quickGroups: ['Groupes de 8 ou plus : veuillez réserver', 'Groupes de 10 ou plus : veuillez réserver', 'Groupes de 12 ou plus : veuillez réserver', 'Groupes de 15 ou plus : veuillez réserver', 'Groupes de 20 ou plus : veuillez réserver'],
  quick: Object.assign({}, fr.pub.quick, { groups: ['Salle privée', 'Privatisation possible', 'Appelez à l’avance pour 8 personnes ou plus'], reservations: ['Sans réservation seulement', 'Clients sans réservation bienvenus', 'Réservation conseillée', 'Veuillez réserver à l’avance'] }),
  groupsLineLabel: 'Votre ligne Groupes', groupsNone: 'Nous n’accueillons pas de grands groupes',
  groupsNeed: 'Touchez une taille, une réponse sur les réservations ou écrivez une ligne, ou touchez « Nous n’accueillons pas de grands groupes ».',
  bookQ2: 'Faut-il réserver une table?', bookLineLabel: 'Votre ligne Réservations',
  bookLinkLabel: 'Lien de réservation (facultatif)', bookLinkEx: 'votre page OpenTable, Resy ou de réservation sur votre site', bookLinkBad: 'Vérifiez le lien de réservation, par exemple votreentreprise.com/reserver.',
  groupsNoLink: 'Laissez les liens hors de la ligne Groupes. Votre lien de réservation a sa propre case plus bas.',
  groupsSavedLink: 'Vos réponses sont sur votre page maintenant. Nous vérifions d’abord un nouveau lien de réservation, habituellement d’ici un jour.',
  socialQ: 'Instagram et Facebook', socialLead: 'Remplissez ceux que vous avez. Votre page y mène.',
  socialNeed: 'Écrivez votre Instagram ou votre Facebook, ou touchez une réponse sous chacun.',
  hoursSavedNow: '✓ Vos heures sont enregistrées.', hoursSentNow: '✓ Vos heures sont envoyées.',
  igLead: 'Écrivez votre nom Instagram, comme @votrebar.', knownLabel: 'Connu pour',
  doorQ: 'Où est votre porte d’entrée?', doorLead: 'Dans une ruelle ou à l’étage? Une photo, prise à votre porte, mène les visiteurs droit à elle.',
  doorPhotoLead: 'Placez-vous dehors pour que la porte (même sans enseigne) soit sur la photo. Votre appareil demandera votre position, pour que les visiteurs aient l’itinéraire jusqu’ici.',
  kinds: { dj: 'DJ', live_music: 'Musique en direct', trivia: 'Quiz', comedy: 'Humour' },
};

// Pub test 2 (Whistler, 2026-11-14; drafts/fresh-eyes-pub2-2026-11-14/REPORT.md). Shared by every type.
// A season the owner sets is named by its dates on every setup screen ("from Oct 15 to Nov 25" / « du 15 oct. au 25 nov. »),
// or "Your other hours" before any are picked; never "summer"/"winter" guessed from its months. {span} is one of the
// seaSpan* lines. A season research named ("Winter hours") keeps the older seasonEditQ / seasonWord words.
Object.assign(en, {
  seaSpanDays: 'from {a} to {b}', seaSpanMonths: 'from {a} to {b}', seaSpanMonth: 'in {a}',
  seasonEditQSpan: 'Your hours {span}', seasonEditQOther: 'Your other hours', seasonDaysHDates: 'Hours on those dates',
  seasonNowSpan: 'Your page has other hours {span}.', closedWarnOther: ' (in your other hours)',
  seasonHoursLineSpan: '{span}: {hours} ✓',
  // Change an answer → Hours → "Yes, all year" with a season stored (bug 3): the dates that would go, and a choice.
  yearAllDropQ: 'Remove your other hours?', yearAllDropLead: 'Your page also has other hours {span}. "Yes, all year" removes them.',
  yearAllDropYes: 'Yes, remove the other hours', yearAllDropYesSub: 'Only your usual hours stay on your page',
  yearAllDropKeep: 'No, keep them', yearAllDropKeepSub: 'Your usual hours and the other hours both stay',
  // Known for etc. (French only): the English-line note without "or tap a quick answer" when the screen has none.
  quickLegacy: { reservations: ['Walk-ins welcome too'] },
});
Object.assign(fr, {
  seaSpanDays: 'du {a} au {b}', seaSpanMonths: '{de}{a} à {b}', seaSpanMonth: 'en {a}',
  seasonEditQSpan: 'Vos heures {span}', seasonEditQOther: 'Vos autres heures', seasonDaysHDates: 'Heures pendant ces dates',
  seasonNowSpan: 'Votre page a d’autres heures {span}.', closedWarnOther: ' (selon vos autres heures)',
  seasonHoursLineSpan: '{span} : {hours} ✓',
  yearAllDropQ: 'Retirer vos autres heures?', yearAllDropLead: 'Votre page a aussi d’autres heures {span}. Avec «\u202fOui, toute l’année\u202f», elles sont retirées.',
  yearAllDropYes: 'Oui, retirer les autres heures', yearAllDropYesSub: 'Seules vos heures habituelles restent sur votre page',
  yearAllDropKeep: 'Non, les garder', yearAllDropKeepSub: 'Vos heures habituelles et les autres heures restent toutes les deux',
  lineEnglishHintNoQuick: 'Ce texte est en anglais, tel qu’il paraît maintenant sur votre page. Gardez-le ou changez les mots.',
  // Older answers saved with the earlier wording still read as the same preset.
  quickLegacy: { reservations: ['Sans réservation aussi'] },
});

// Pub test 3 (Whistler, 2026-11-14): "How often?" on each event in the setup (the edit page's list), each event's how
// often on the Events row in Change an answer, "Every day:" for a deal on every day, and the reopened year question's
// "Change my Apr 20 – Jun 30 hours" (the stored dates, opened with their own day hours) once a season is stored.
Object.assign(en, {
  howOften: 'How often?', stOften: '{title}: {often}', everyDayPrefix: 'Every day: ',
  allYearLeadSea: 'To change your other hours, tap Change.', seaChange: 'Change my {a} – {b} hours', seaChangeSub: 'Your dates and the hours for each day stay as they are',
});
Object.assign(fr, {
  howOften: 'À quelle fréquence?', stOften: '{title} : {often}', everyDayPrefix: 'Tous les jours : ',
  allYearLeadSea: 'Pour changer vos autres heures, touchez Modifier.', seaChange: 'Modifier mes heures du {a} au {b}', seaChangeSub: 'Vos dates et les heures de chaque jour restent comme elles sont',
});

// Restaurant test 1 (Whistler, 2026-11-14; Whistler Roam drafts/fresh-eyes-restaurant1-2026-11-14/REPORT.md). Shared by
// every type except the kitchen words, which pubs and lounges replace with their own (en.pub / fr.pub).
Object.assign(en, {
  // Lunch and dinner on one day: a second time on the day card (the edit page's "+ second time").
  addSecond: '+ Add a second time (lunch & dinner)', removeSecond: 'Remove this time', secondLbl: 'and',
  // The kitchen / last seating question (restaurants; pubs keep "Does your kitchen close before the bar?").
  kitchenQ: 'When does the kitchen close / last seating?', kitchenLead: 'People planning a late dinner want to know the last time they can sit down to eat.',
  kitchenEarlier: 'Earlier than we close: pick the time', kitchenSame: 'Food until we close', kitchenNone: 'We don’t serve food',
  kitchenTimeQ: 'When does the kitchen close / last seating?', kitchenTimeLead: 'The same time every night is fine. If it changes on weekends, add a note.',
  kitchenAt: 'Kitchen closes / last seating at', kitchenNoteLabel: 'Different on some nights? (optional)', kitchenNoteEx: 'Fri and Sat, last seating at 10 PM',
  kitchenSaid: { same: 'You said: food until you close.', earlier: 'You said: the kitchen closes (last seating) at {t}.', none: 'You said: you don’t serve food.' },
  // "We're closed part of the year": closing twice a year is two yearly closures.
  openTwice: 'Closed twice a year, like a spring and a fall shoulder season? Add each one under Holidays & closures and tick “Every year”.',
  openTwiceHave: 'You already close {list} every year.',
  // Service dogs, ticked for you on "No dogs".
  serviceDogsTicked: 'Service dogs welcome is ticked for you. Tap it to untick.',
});
Object.assign(fr, {
  addSecond: '+ Ajouter une deuxième plage (midi et soir)', removeSecond: 'Retirer cette plage', secondLbl: 'et',
  kitchenQ: 'À quelle heure la cuisine ferme-t-elle (dernier service)?', kitchenLead: 'Les gens qui prévoient un souper tardif veulent savoir jusqu’à quelle heure ils peuvent s’attabler.',
  kitchenEarlier: 'Plus tôt que la fermeture : choisir l’heure', kitchenSame: 'Nourriture jusqu’à la fermeture', kitchenNone: 'Nous ne servons pas de nourriture',
  kitchenTimeQ: 'À quelle heure la cuisine ferme-t-elle (dernier service)?', kitchenTimeLead: 'La même heure tous les soirs, c’est parfait. Si elle change la fin de semaine, ajoutez une note.',
  kitchenAt: 'La cuisine ferme (dernier service) à', kitchenNoteLabel: 'Différent certains soirs? (facultatif)', kitchenNoteEx: 'Ven. et sam., dernier service à 22 h',
  kitchenSaid: { same: 'Vous avez dit : nourriture jusqu’à la fermeture.', earlier: 'Vous avez dit : la cuisine ferme (dernier service) à {t}.', none: 'Vous avez dit : vous ne servez pas de nourriture.' },
  openTwice: 'Fermé deux fois par année, comme au printemps et à l’automne? Ajoutez chaque période sous Jours fériés et fermetures et cochez « Chaque année ».',
  openTwiceHave: 'Vous fermez déjà chaque année : {list}.',
  serviceDogsTicked: 'Chiens d’assistance bienvenus est coché pour vous. Touchez-le pour le décocher.',
});
// A restaurant's happy hour example (pubs keep the pints).
Object.assign(en.pub, { whatsOnEx: en.whatsOnEx });
Object.assign(fr.pub, { whatsOnEx: fr.whatsOnEx });
en.whatsOnEx = '$8 wine and half-price small plates';
fr.whatsOnEx = 'Vin à 8 $ et petites assiettes à moitié prix';

// Restaurant test 2 (Whistler, 2026-11-14; Whistler Roam drafts/fresh-eyes-restaurant2-2026-11-14/REPORT.md). Shared by
// every type: French setup words saved as French, a happy hour between lunch and dinner, the kitchen's "Keep", the spend
// guess's source, the tasting event and the restaurant events lead.
Object.assign(en, {
  frOnlyHint: 'Your French version is on your French page. Write it in English here to show it on your English page too.',
  frPageOnly: 'Written in French, so it shows on your French page only. For your English page, add it in English on your edit page.',
  happySplit: 'Is the bar open between lunch and dinner? Change your hours so they run through.',
  happySplitBtn: 'Change my hours',
  kitchenKeep: 'Keep {t}', kitchenKeepIt: 'Keep this answer',
  spendGuessed: 'We guessed from your listing: “{x}”.',
  musicLeadRestaurant: 'Like live music, a tasting (wine, sake or whisky), trivia, a chef’s table or a paint night.',
  specialsMany: 'Up to 7 specials, please. Remove one to add another.',
});
Object.assign(fr, {
  frOnlyHint: 'Votre version française est sur votre page française. Écrivez-la en anglais ici pour l’afficher aussi sur votre page anglaise.',
  frPageOnly: 'Écrit en français : visible sur votre page française seulement. Pour votre page anglaise, ajoutez-le en anglais sur votre page de modification.',
  happySplit: 'Le bar reste ouvert entre le dîner et le souper ? Changez vos heures pour qu’elles se suivent.',
  happySplitBtn: 'Changer mes heures',
  kitchenKeep: 'Garder {t}', kitchenKeepIt: 'Garder cette réponse',
  // Café test 2 (Whistler, 2026-11-15): the French line doesn't quote research's English line.
  spendGuessed: 'Estimation d’après les prix trouvés en ligne.',
  musicLeadRestaurant: 'Comme de la musique en direct, une dégustation (vin, saké ou whisky), un quiz, une table du chef ou une soirée peinture.',
  specialsMany: 'Jusqu’à 7 spéciaux, s’il vous plaît. Retirez-en un pour en ajouter un autre.',
});
en.kinds.tasting = 'Tasting';
fr.kinds.tasting = 'Dégustation';

// Restaurant test 3 (Whistler, 2026-11-15; Whistler Roam drafts/fresh-eyes-restaurant3-2026-11-15/REPORT.md). Shared by
// every type: two times a day explained, a year that changes for part of it (a shoulder season), and the events lead.
// Québec meal words: déjeuner = breakfast, dîner = lunch, souper = dinner.
Object.assign(en, {
  twoTimesMax: 'Up to two times a day. Breakfast runs into lunch? Start the first time earlier (for example 8 AM – 3 PM).',
  allYearPart: 'No, different for part of the year (like shoulder season)', allYearPartSub: 'You pick the dates next',
  musicQ: 'Anything on regularly? Weekly or monthly.',
  placeGuess: 'We picked “{kind}” from your listing. Tap another one if it’s not right. Nothing is saved until you tap Save.',
});
Object.assign(fr, {
  twoTimesMax: 'Jusqu’à deux plages par jour. Le déjeuner se poursuit jusqu’au dîner ? Faites commencer la première plage plus tôt (par exemple 8 h – 15 h).',
  allYearPart: 'Non, c’est différent une partie de l’année (comme l’intersaison)', allYearPartSub: 'Vous choisissez les dates ensuite',
  musicQ: 'Quelque chose de régulier ? Chaque semaine ou chaque mois.',
  placeGuess: 'Nous avons choisi « {kind} » d’après votre fiche. Touchez-en un autre s’il ne convient pas. Rien n’est enregistré avant que vous touchiez Enregistrer.',
});

// Café test 1 on Whistler (2026-11-15; Whistler Roam drafts/fresh-eyes-cafe1-2026-11-15/REPORT.md). Shared by every type:
// "open but closing early" under the holiday tiles, a time warning that knows the other hours, and the specials box's
// character count. Cafés: no "Open after midnight?", a second time without "lunch & dinner", and where events go.
Object.assign(en, {
  holEarly: 'Open that day but closing early or opening late? Leave it unticked and message us the date and time.',
  outsideNowFine: ' (your hours right now; fine in your {a} – {b} hours)',
  outsideUsualFine: ' (your usual hours; fine in your {a} – {b} hours)',
  outsideSeaOnly: ' (in your {a} – {b} hours; fine the rest of the year)',
  specialCount: '{n} of {max} characters',
});
Object.assign(fr, {
  holEarly: 'Ouvert ce jour-là, mais vous fermez plus tôt ou ouvrez plus tard ? Ne le cochez pas et écrivez-nous la date et l’heure.',
  outsideNowFine: ' (vos heures en ce moment; c’est correct selon vos heures du {a} au {b})',
  outsideUsualFine: ' (vos heures habituelles; c’est correct selon vos heures du {a} au {b})',
  outsideSeaOnly: ' (selon vos heures du {a} au {b}; c’est correct le reste de l’année)',
  specialCount: '{n} caractères sur {max}',
});
Object.assign(en.cafe, {
  addSecond: '+ Add a second time',
  twoTimesMax: 'Up to two times a day.',
  finishEvents: 'Got a regular event? Add it under Weekly events on your edit page.',
});
Object.assign(fr.cafe, {
  addSecond: '+ Ajouter une deuxième plage',
  twoTimesMax: 'Jusqu’à deux plages par jour.',
  finishEvents: 'Un événement régulier ? Ajoutez-le sous Événements de la semaine, sur votre page de modification.',
});

// Brewery test 1 on Whistler (2026-11-15; Whistler Roam drafts/fresh-eyes-brewery1-2026-11-15/REPORT.md). Shared by every
// type: a second "other hours" period (a spring and a fall shoulder season), named by its dates like the first; "Copy the
// hours from …"; removing one of two; dates that overlap; a usual day changed while a period still has its old time; the
// event box's counter and "name, then the rest". Breweries, pubs and lounges: a second time "if you close in between".
Object.assign(en, {
  seasonEditQSecond: 'Your second stretch of other hours',
  seasonEditLeadDates: 'Pick the first and last day, then tap Change beside any day that’s different. Any day can be open, even one that’s closed the rest of the year.',
  seaAdd: '+ Add a second stretch with different hours', seaAddSub: 'Like a spring and a fall shoulder season. You pick the dates next',
  seaAddLink: 'A second stretch with different hours too? Save these and add it',
  seaCopy: 'Copy the hours from {a} – {b}', seaRemove: 'Remove these hours',
  seaDropQ: 'Remove your hours {span}?', seaDropLead: 'Only these hours are removed. Your usual hours and your other stretch stay as they are.', seaDropYes: 'Yes, remove them',
  seasonOverlap: 'These dates overlap your {a} – {b} hours. Please pick dates that don’t overlap.',
  seaStale: 'Your {a} – {b} hours still say {what}. Change them too?', seaStaleYes: 'Yes, change them too', seaStaleDone: '✓ Your {a} – {b} hours are changed too.',
  eventLeft: '{n} characters left', eventLeft1: '1 character left',
  eventSplit: 'Name: “{title}”. The rest shows under it: “{detail}”.',
  eventLong: 'Please keep the name to 40 characters. Put a comma after the name, and the rest shows under it.',
  eventDetailLong: 'That’s a little long. Please keep what comes after the name to 80 characters.',
});
Object.assign(fr, {
  seasonEditQSecond: 'Votre deuxième période d’autres heures',
  seasonEditLeadDates: 'Choisissez le premier et le dernier jour, puis touchez Modifier à côté d’une journée différente. Toute journée peut être ouverte, même une qui est fermée le reste de l’année.',
  seaAdd: '+ Ajouter une deuxième période aux heures différentes', seaAddSub: 'Comme une intersaison au printemps et une autre à l’automne. Vous choisissez les dates ensuite',
  seaAddLink: 'Une deuxième période aux heures différentes aussi? Enregistrez celles-ci et ajoutez-la',
  seaCopy: 'Copier les heures du {a} au {b}', seaRemove: 'Retirer ces heures',
  seaDropQ: 'Retirer vos heures {span}?', seaDropLead: 'Seules ces heures sont retirées. Vos heures habituelles et votre autre période restent comme elles sont.', seaDropYes: 'Oui, les retirer',
  seasonOverlap: 'Ces dates chevauchent vos heures du {a} au {b}. Choisissez des dates qui ne se chevauchent pas.',
  seaStale: 'Vos heures du {a} au {b} indiquent encore {what}. Les changer aussi?', seaStaleYes: 'Oui, les changer aussi', seaStaleDone: '✓ Vos heures du {a} au {b} sont changées aussi.',
  eventLeft: 'Il reste {n} caractères', eventLeft1: 'Il reste 1 caractère',
  eventSplit: 'Nom : « {title} ». Le reste s’affiche dessous : « {detail} ».',
  eventLong: 'Gardez le nom à 40 caractères au plus. Mettez une virgule après le nom, et le reste s’affichera dessous.',
  eventDetailLong: 'C’est un peu long. Gardez ce qui suit le nom à 80 caractères au plus.',
});
// A second time for a place with no lunch and dinner services (a taproom, a pub, a lounge): "if you close in between".
for (const k of ['brewery', 'pub']) {
  Object.assign(en[k], { addSecond: '+ Add a second time (if you close in between)', twoTimesMax: 'Up to two times a day.' });
  Object.assign(fr[k], { addSecond: '+ Ajouter une deuxième plage (si vous fermez entre les deux)', twoTimesMax: 'Jusqu’à deux plages par jour.' });
}
// No-kitchen breweries: the tap list stays an optional tile, and the finish screen names it while there is no menu link.
Object.assign(en.brewery, { finishTap: 'Add your tap list' });
Object.assign(fr.brewery, { finishTap: 'Ajouter votre liste des bières' });
Object.assign(en.brewery.kindCidery, { finishTap: 'Add your cider list' });
Object.assign(fr.brewery.kindCidery, { finishTap: 'Ajouter votre liste des cidres' });
Object.assign(en.brewery.kindNeutral, { finishTap: 'Add your drinks list' });
Object.assign(fr.brewery.kindNeutral, { finishTap: 'Ajouter votre liste des boissons' });
Object.assign(en.brewery.kindDistillery, { finishTap: 'Add your cocktail list' });
Object.assign(fr.brewery.kindDistillery, { finishTap: 'Ajouter votre carte des cocktails' });
// A brewery tour (it was a distillery-only kind); the chip names it.
en.brewery.kinds = Object.assign({}, en.brewery.kinds, { tour: 'Brewery tour' });
fr.brewery.kinds = Object.assign({}, fr.brewery.kinds, { tour: 'Visite de la brasserie' });
en.brewery.kindCidery.kinds = Object.assign({}, en.brewery.kindCidery.kinds, { tour: 'Cidery tour' });
fr.brewery.kindCidery.kinds = Object.assign({}, fr.brewery.kindCidery.kinds, { tour: 'Visite de la cidrerie' });
en.brewery.kindNeutral.kinds = Object.assign({}, en.brewery.kindNeutral.kinds, { tour: 'Tour' });
fr.brewery.kindNeutral.kinds = Object.assign({}, fr.brewery.kindNeutral.kinds, { tour: 'Visite' });

// Brewery test 2 (Whistler, 2026-11-16; Whistler Roam drafts/fresh-eyes-brewery2-2026-11-16/REPORT.md). Shared by every
// type: the events screen's closed-day heads-up, the seasonal kitchen question for two stretches of other hours, the
// kids pre-pick note, "Saturday" beside Sat–Sun, the happy hour count's reason, and the last screen's French-only line.
Object.assign(en, {
  closedWarnNight: 'Heads up: you’re closed on {days}{when}. Your page says so beside it, and never shows it as on that day.',
  kitchenSeasonQ2: 'In your {a} – {b} and {a2} – {b2} hours, when does the kitchen close?',
  kidsGuess: 'We picked this from what’s on your page. Tap another answer if that’s not right.',
  copySat: 'Saturday',
  roomDays: '(the days, “{days}”, go in front on your page)',
  frOnlyFinish: 'Some of your answers are in French only, so they show on your French page only. To show them on your English page too, add them in English on your edit page.',
});
Object.assign(fr, {
  closedWarnNight: 'Attention : vous êtes fermé le {days}{when}. Votre page le dira à côté, et ne l’affichera jamais comme ayant lieu ce jour-là.',
  kitchenSeasonQ2: 'Pendant vos heures du {a} au {b} et du {a2} au {b2}, à quelle heure la cuisine ferme-t-elle?',
  kidsGuess: 'Nous l’avons choisi d’après ce qui est sur votre page. Touchez une autre réponse si ce n’est pas juste.',
  copySat: 'Samedi', dayPrefixFr: true,
  roomDays: '(les jours, « {days} », s’ajoutent devant sur votre page)',
  frOnlyFinish: 'Certaines de vos réponses sont en français seulement : elles paraissent sur votre page française seulement. Pour les afficher aussi sur votre page anglaise, ajoutez-les en anglais sur votre page de modification.',
});

// Brewery test 3 (Whistler, 2026-11-16; Whistler Roam drafts/fresh-eyes-brewery3-2026-11-16/REPORT.md).
// Every type: back on the year question with stretches of other hours stored, the first button keeps them; the happy
// hour and events heads-up names days closed only in a stretch apart from days closed all year; an inline Undo after
// "Remove" on an event; the last screen's French-only line when the place has no French story (its French page isn't
// up yet, so the events show on the English page in short form).
Object.assign(en, {
  yearKeep: 'No change, keep my other hours',
  closedWarnMix: ', and on {days} {when}',
  nightUndo: 'Removed “{title}”.', nightUndoBtn: 'Undo', nightUndoNoName: 'Event removed.',
  frOnlyFinishNoStory: 'Some of your answers are in French only. Your French page goes up once your story in French is on your page. Until then, an event shows on your English page in short form (its kind and time, like “Live music 8 PM”), and your other French-only answers don’t show yet. Add your story in French, or add these answers in English, on your edit page.',
});
Object.assign(fr, {
  yearKeep: 'Aucun changement, garder mes autres heures',
  closedWarnMix: ', et le {days} {when}',
  nightUndo: '« {title} » retiré.', nightUndoBtn: 'Annuler', nightUndoNoName: 'Événement retiré.',
  frOnlyFinishNoStory: 'Certaines de vos réponses sont en français seulement. Votre page française paraîtra dès que votre histoire en français sera sur votre page. D’ici là, un événement paraît sur votre page anglaise en version courte (son genre et son heure, comme « Live music 8 PM »), et vos autres réponses en français ne paraissent pas encore. Écrivez votre histoire en français à l’étape « {story} », ou ajoutez ces réponses en anglais sur votre page de modification.',
});
// A taproom with no kitchen of its own: the menu step's buttons, sub-screens and "sent" screen say "tap list" (a cidery
// "cider list", a distillery "cocktail list", a kind not picked yet "drinks list"); owner-setup-client.js kindWords lays
// these over the words once the food answer is saved and isn't "our own kitchen". All four French names are feminine.
function tapWordsEn(x) {
  const X = x.charAt(0).toUpperCase() + x.slice(1);
  return {
    menuQ: `How should we add your ${x}?`, snap: `Take photos of my ${x}`, snapSub: 'Snap your chalkboard, or each page', upload: `Upload my ${x} (a file or photos)`, web: `My ${x} is on my website`,
    menuSocial: `My ${x} is on Facebook or Instagram`, emailQ: `Email your ${x} to us`, emailLead: `Send a photo or a file of your ${x}. Put “{name}” in the subject.`,
    mailSubject: `${X} for {name}`, menuSentEmail: `✓ You said you’ll email your ${x}.`, menuNote: `Sent from the easy setup. Please add our ${x} to our page.`,
    menuSentQ: `Your ${x} is sent ✓`, menuNewer: 'Want to send a newer one?', menuSent: `✓ Your ${x} is sent.`,
    webQ: `Is this where your ${x} is?`, webLead: `We filled in your website’s address. If your ${x} has its own page, type its name after the last /.`,
    webQEmpty: `Where is your ${x} online?`, webLabel: `${X} web address`, webEmpty: `Please type the address of your ${x}, like www.yourplace.com/menu.`,
    upQ: `Upload your ${x}`, upQSome: `Your ${x}`, upLead: `Pick the file your ${x} is in. A file or photos both work.`, upPick: `Choose my ${x} file`, sendMenu: `Send my ${x}`,
    camLead: `Hold your phone over the ${x} or chalkboard so it all fits.`,
    menuSocialQ: `Where is your ${x}?`, menuSocialLead: `Paste the link to your Facebook or Instagram page or post with the ${x}. Or type the page name and we’ll find it.`,
    savedMenuSocialName: `We’ll find your ${x} on that page and add it within a day.`,
  };
}
function tapWordsFr(x) { // x: « liste des bières » (feminine)
  const X = x.charAt(0).toUpperCase() + x.slice(1);
  return {
    menuQ: `Comment ajouter votre ${x}?`, snap: `Photographier ma ${x}`, snapSub: 'Votre tableau, ou chaque page', upload: `Téléverser ma ${x} (un fichier ou des photos)`, web: `Ma ${x} est sur mon site Web`,
    menuSocial: `Ma ${x} est sur Facebook ou Instagram`, emailQ: `Envoyez-nous votre ${x} par courriel`, emailLead: `Envoyez une photo ou un fichier de votre ${x}. Indiquez « {name} » dans l’objet.`,
    mailSubject: `${X} de {name}`, menuSentEmail: `✓ Vous avez dit que vous enverrez votre ${x} par courriel.`, menuNote: `Envoyé depuis la configuration simple. Merci d’ajouter notre ${x} à notre page.`,
    menuSentQ: `Votre ${x} est envoyée ✓`, menuNewer: 'Voulez-vous en envoyer une plus récente?', menuSent: `✓ Votre ${x} est envoyée.`,
    webQ: `Votre ${x} est-elle à cette adresse?`, webLead: `Nous avons inscrit l’adresse de votre site Web. Si votre ${x} a sa propre page, tapez son nom après le dernier /.`,
    webQEmpty: `Où est votre ${x} en ligne?`, webLabel: `Adresse Web de la ${x}`, webEmpty: `Écrivez l’adresse de votre ${x}, comme www.votreendroit.com/menu.`,
    upQ: `Téléversez votre ${x}`, upQSome: `Votre ${x}`, upLead: `Choisissez le fichier de votre ${x}. Un fichier ou des photos, les deux fonctionnent.`, upPick: `Choisir le fichier de ma ${x}`, sendMenu: `Envoyer ma ${x}`,
    camLead: `Tenez votre téléphone au-dessus de la ${x} ou du tableau pour que tout soit visible.`,
    menuSocialQ: `Où est votre ${x}?`, menuSocialLead: `Collez le lien de votre page ou publication Facebook ou Instagram avec la ${x}. Ou tapez le nom de la page et nous la trouverons.`,
    savedMenuSocialName: `Nous trouverons votre ${x} sur cette page et l’ajouterons d’ici un jour.`,
  };
}
en.brewery.tapWords = tapWordsEn('tap list'); fr.brewery.tapWords = tapWordsFr('liste des bières');
en.brewery.kindCidery.tapWords = tapWordsEn('cider list'); fr.brewery.kindCidery.tapWords = tapWordsFr('liste des cidres');
en.brewery.kindNeutral.tapWords = tapWordsEn('drinks list'); fr.brewery.kindNeutral.tapWords = tapWordsFr('liste des boissons');
en.brewery.kindDistillery.tapWords = tapWordsEn('cocktail list'); fr.brewery.kindDistillery.tapWords = tapWordsFr('carte des cocktails');

// Distillery test 1 (Whistler, 2026-11-16): a stretch with every day closed is a closure, not other hours. The message
// says where it goes, and the button under it drops the empty stretch and carries on. Pubs and restaurants have the
// kitchen question in between, so theirs says "a little further on".
// The story box holding research's text is selected on its first tap: the hint says so (the old one, "Change any words
// right in the box", stays for an owner's own story, which is never selected).
// The last screen at 100% with a tile still open (a cocktail list with no kitchen): never "To reach 100%" under "100%".
en.stillAdd = 'You can still add'; fr.stillAdd = 'Vous pouvez encore ajouter';
// A holiday that is always on a weekday the place is closed (Family Day for a place closed Mondays).
en.holClosedDay = 'You’re closed {day}s'; fr.holClosedDay = 'Vous êtes fermé le {day}';
// Indoor test 11 (2026-11-19; Kim, open on long-weekend Mondays): a holiday on a day she's usually closed can be opened.
en.groupsGuess = 'We found this online. Check it, and change any words that aren’t right.'; fr.groupsGuess = 'Nous avons trouvé ceci en ligne. Vérifiez-le et changez les mots qui ne conviennent pas.';
en.holOpenThis = 'Open this holiday'; fr.holOpenThis = 'Ouvrir ce jour férié';
en.holOpenOn = 'Open (Open on holidays is on)'; fr.holOpenOn = 'Ouvert (Ouvert les jours fériés est activé)';
en.holOpenNote = 'Open on holidays is on: stat holidays and Christmas week days you’re usually closed show open, with your weekend hours. Closed on one, like Christmas Day? Tap it above. Tap an open holiday to turn this off.';
fr.holOpenNote = 'Ouvert les jours fériés est activé : les jours fériés et les jours de la semaine de Noël où vous êtes habituellement fermé s’affichent ouverts, avec vos heures de fin de semaine. Fermé l’un d’eux, comme Noël? Touchez-le ci-dessus. Touchez un jour férié ouvert pour désactiver.';
// Tour test 5 (Whistler, 2026-11-17): the box is no longer selected on its first tap (one tap and typing wiped Rob's
// description): typing adds to the end, and replacing it is the link under the hint (or the ✕).
en.storyResearchHint = 'This is what your page says now. Typing adds to the end of it.';
fr.storyResearchHint = 'Voici ce que dit votre page maintenant. Ce que vous tapez s’ajoute à la fin.';
en.storyReplaceLink = 'Clear it and write my own'; fr.storyReplaceLink = 'L’effacer et écrire le mien';
Object.assign(en, {
  seasonAllClosed: 'Closed the whole time? That goes on the next screen under “Closed for a week or two”.',
  seasonAllClosedSoon: 'Closed the whole time? That goes a little further on, under “Closed for a week or two”.',
  seasonAllClosedBtn: 'Skip these dates and keep going',
});
Object.assign(fr, {
  seasonAllClosed: 'Fermé tout ce temps? Cela va à l’écran suivant, sous « Fermé une semaine ou deux ».',
  seasonAllClosedSoon: 'Fermé tout ce temps? Cela va un peu plus loin, sous « Fermé une semaine ou deux ».',
  seasonAllClosedBtn: 'Passer ces dates et continuer',
});

// Distillery test 2 (Whistler, 2026-11-16; Whistler Roam drafts/fresh-eyes-distillery2-2026-11-16/REPORT.md). Every type:
// each happy hour's own "All year / Only some months" with two or more; a deal's room counter with no days picked yet and
// « 0 caractère »; the Events row names every event with its days.
Object.assign(en, {
  happySeasonEach: 'Is happy hour {n} all year?',
  roomDaysNone: '(the days go in front on your page)',
  stEvents: '{n} events: {list}', stEvents1: '1 event: {list}', evDaily: 'daily', evAppt: 'by appointment', evBiweekly: 'every other {days}',
});
Object.assign(fr, {
  happySeasonEach: 'Le 5 à 7 nº {n} est-il offert toute l’année?',
  roomDaysNone: '(les jours s’ajoutent devant sur votre page)',
  charLeft0: 'Il reste 0 caractère',
  stEvents: '{n} événements : {list}', stEvents1: '1 événement : {list}', evDaily: 'tous les jours', evAppt: 'sur rendez-vous', evBiweekly: '{days}, une semaine sur deux',
});

// Café test 6 (2026-11-12): French spacing in every French setup string: a no-break space before « : » and a narrow
// no-break space before « ? » and « ! » ("Noël : …", "Facultatif : …", "Options sans gluten ?"), never split from the
// word before it. Times (7:00), addresses (https://) and anything not followed by a space or the end are left alone.
function frSpacing(t) {
  return String(t)
    .replace(/([^\s\u00a0\u202f\d/])[ \u00a0\u202f]?:(?=[\s»”)]|$)/g, '$1\u00a0:')
    .replace(/([^\s\u00a0\u202f?!])[ \u00a0\u202f]?([?!]+)(?=[\s»”)]|$)/g, '$1\u202f$2')
    // Brewery test 2 (Whistler, 2026-11-16): a narrow no-break space before « ; » too (« … jusqu’à 21 h ; chiens sur la
    // terrasse »). An HTML entity's own semicolon (&amp;) is left alone.
    .replace(/(&[a-zA-Z#0-9]{1,8};)|([^\s\u00a0\u202f;])[ \u00a0\u202f]?;(?=[\s»”)]|$)/g, (m, ent, c) => (ent ? ent : `${c}\u202f;`))
    // Distillery test 2 (2026-11-13): « 91 % » never wraps before the sign.
    .replace(/(\d|\})[ \u202f]%/g, '$1\u00a0%')
    // Cocktail test 2 (2026-11-13): « 15 $ » never wraps before the sign either.
    .replace(/(\d|\})[ \u202f]\$/g, '$1\u00a0$');
}
// Tours and guided experiences (Dayton, 2026-11-16: "build the tours setup"): tour words and the tour-only screens (What you
// offer, Price, Booking, Good to know, and the minimum age on Who can come), laid over the words above for a tour's setup
// (server.js renderOwnerSetupPage). Holidays end the Hours step and Instagram and Facebook are one screen, as for wineries.
// The story and Groups screens are the brewery's (Known for on the story screen; the booking link on Groups).
en.tour = {
  hiLead: 'Let’s get your tour page ready, one question at a time. About 10 to 20 minutes. You can stop any time and carry on later.',
  timeLine: 'About 10 to 20 minutes. You can stop any time and carry on later.',
  labels: { basics: 'Address, phone and website', hours: 'When you run', tour: 'What you offer', price: 'Price', booking: 'Booking', offer: 'Who can come', photos: 'Photos',
    story: 'Your story and Known for', bring: 'Good to know', groups: 'Groups and private bookings', social: 'Instagram and Facebook', door: 'Where do people meet you?' },
  noLabels: { social: 'not on Instagram or Facebook', groups: 'no big groups', booking: 'no online bookings' },
  stStoryKnown: 'Known for on your page, story within a day', stGroupsLink: 'on your page, new booking link within a day',
  // Dayton (2026-11-18, tour test 15): tours have no meeting-spot question; the address is the business address.
  basicsQ: 'Is this your address, phone and website?',
  photosLead: 'Your trips, your guides, your guests having fun. Three photos is perfect.', photosNoMore: 'No, I’m done with photos',
  // When you run (the Hours step)
  allYearClosed: 'We only run part of the year', allYearClosedSub: 'Like a winter season, December to April. You pick the dates.',
  hoursQ: 'Are these still your hours?', needOpenDayAppt: 'Please set at least one day you run. No set hours? Tap “We don’t have set hours” below.',
  noSetHours: 'We don’t have set hours. Trips are by booking only', noSetHoursNow: 'No set hours. Trips are by booking only ✓',
  noSetHoursSaved: 'Your old weekly hours are off your page. It says “Book ahead · tours by reservation”.',
  // What you offer
  tkindQ: 'What do you offer?', tkindLead: 'Pick up to 3. They show on your card and help Build My Trip find you.',
  tkindNeed: 'Please tap the kind of tour you run (up to 3).', tkindMax: 'Up to 3. Tap one you picked to take it off first.',
  tlengthQ: 'How long does a trip take?', tlengths: { '1h': 'About 1 hour', '1-2h': '1 to 2 hours', '2-3h': '2 to 3 hours', half: 'Half a day', full: 'A full day', multi: 'Several days' },
  tlengthNeed: 'Please tap how long a trip takes. More than one? Pick the one most people book.',
  guessCheck: 'We picked this from your page. Check it, and tap another if it’s changed.',
  kindsGuess: 'We picked these from your page. Check them: tap to change.', tpriceGuess: 'We picked this from your page. Check it, and type the new price if it’s changed.',
  // Price
  tpriceQ: 'What does it cost per person?', tpriceLead: 'Your lowest price for one adult. It shows on your card as “From $X”.', tpriceLeadPick: 'Your card will say “From {x}”.',
  tpriceLabel: 'Price per person, in dollars', tpriceOver: 'A price over ${n} is checked first and shows within a day.', tpriceWaiting: 'You sent {x}. We’re checking it; it will show within a day.',
  tprivQ: 'Private tours? (optional)', tprivLead: 'The price for a private trip, for the whole group. Leave it empty if you don’t run them.', tprivLabel: 'Private tours from, in dollars',
  tpriceNeed: 'Please type your price per person in dollars, like 129.', tprivNeed: 'Please type the private tour price in dollars, like 900, or leave it empty.',
  tpriceSavedLive: 'Your price is on your page and your card now.', tpriceSavedDay: 'We check prices over $1,000 first. It’ll show within a day.', tpriceCard: 'From {x}',
  // Booking
  tbookQ: 'How do people book?', tbookLead: 'Your booking link puts a Book button on your page.',
  bookLinkLabel: 'Booking link', bookLinkEx: 'your website’s booking page, or your FareHarbor or Rezdy page', noBookLink: 'We don’t take bookings online',
  bookLinkBad: 'Please check the booking link, for example yourtours.com/book.',
  taheadQ: 'Do people need to book ahead?', taheadYesNo: { yes: 'Yes', no: 'No, people can just come by' }, taheadHow: 'How far ahead? (optional)',
  taheads: { same_day: 'Same day is fine', day: 'A day ahead', '48h': '48 hours ahead', week: 'A week ahead' },
  taheadNeed: 'Please tap how far ahead people should book.', tbookNeed: 'Please add your booking link, or answer “Do people need to book ahead?”.',
  tbookSavedLink: 'Your answers are on your page now. We check a new booking link first, usually within a day.',
  // Who can come
  offerQ: 'Who can come?', offerLead: 'Families and dog owners check this before they book.',
  tageQ: 'From what age?', tages: { all: 'All ages', 5: '5+', 6: '6+', 8: '8+', 10: '10+', 12: '12+', 14: '14+', 16: '16+', 19: '19+' }, tadult: 'Under 18s come with an adult',
  // Tour test 12 (Whistler, 2026-11-18; Kayla): the rule's small choice.
  tadultAges: { 18: 'Under 18s', 19: 'Under 19s' }, tadultHows: { adult: 'come with an adult', waiver: 'need a parent or guardian to sign the waiver' },
  tadultRule: { adult: 'Under {age}s come with an adult', waiver: 'Under {age}s need a parent or guardian to sign the waiver' },
  tageNeed: 'Please tap the youngest age you take (or All ages).',
  // Good to know
  bringQ: 'Good to know', bringLead: 'What should people bring or wear? Anything about the weather? Two or three short lines.',
  bringEx: 'Dress warm: we supply helmets and gloves. We call you if the weather cancels a trip.',
  bringNeed: 'Please type a line, or tap one of the answers below.', bringNoLink: 'Please leave links out of this line. Your booking link has its own box on Booking.',
  // Your story and Known for
  storyQ: 'Tell visitors about your tours', storyEx: 'A family-run outfitter since 1998. Small groups, local guides, and hot chocolate at the top.',
  knownQ: 'What are you known for?', knownLead: 'One line is perfect. It shows at the top of “Plan your visit” and on your card.', knownEx: 'Small groups and the best views of the valley',
  storyKnownSaved: 'Your Known for line is on your page now. Your story will show within a day.',
  // Groups and private bookings
  groupsQ: 'Groups: from what size should they book ahead?', groupsLead: 'Tap a size, then add private tours or team outings in your own words.',
  groupsEx: 'Groups of 10 or more: please book ahead. Private charters for up to 12', groupsLine: 'Groups of {n} or more: please book ahead',
  quickGroups: ['Groups of 8 or more: please book ahead', 'Groups of 10 or more: please book ahead', 'Groups of 12 or more: please book ahead', 'Groups of 15 or more: please book ahead', 'Groups of 20 or more: please book ahead'],
  groupsLineLabel: 'Your Groups line', groupsNone: 'We can’t take big groups', groupsNeed: 'Please tap a size or type a line, or tap “We can’t take big groups”.',
  groupsNoLink: 'Please leave links out of the Groups line. Your booking link has its own box below.', groupsSavedLink: 'Your Groups line is on your page now. We check a new booking link first, usually within a day.',
  // Instagram and Facebook on one screen, and the hours line on the holidays screen
  socialQ: 'Instagram and Facebook', socialLead: 'Fill in the ones you have. Your page links to them.', socialNeed: 'Please type your Instagram or Facebook, or tap an answer under each one.',
  hoursSavedNow: '✓ Your hours are saved.', hoursSentNow: '✓ Your hours are sent.', igLead: 'Type your Instagram name, like @yourtours.',
  // Where do people meet you?
  doorQ: 'Where do people meet you?', doorLead: 'The office, the dock, the trailhead: wherever people check in. One photo, taken right there, walks visitors to the spot.',
  doorHere: 'Are you at your meeting spot right now?', mapFailQ: 'Send a photo of your meeting spot',
  doorPhotoQ: 'Take a photo of your meeting spot', doorPhotoLead: 'Stand where people meet you, with your sign or vehicle in the picture if you can. Your device will ask to share your location, so visitors get directions to this spot.',
};
fr.tour = {
  hiLead: 'Préparons la page de vos activités, une question à la fois. Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  timeLine: 'Environ 10 à 20 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { basics: 'Adresse, téléphone et site Web', hours: 'Vos heures et votre saison', tour: 'Ce que vous offrez', price: 'Prix', booking: 'Réservations', offer: 'Qui peut venir', photos: 'Photos',
    story: 'Votre histoire et ce pour quoi vous êtes connus', bring: 'Bon à savoir', groups: 'Groupes et réservations privées', social: 'Instagram et Facebook', door: 'Où vous rejoint-on?' },
  noLabels: { social: 'pas sur Instagram ni Facebook', groups: 'pas de grands groupes', booking: 'pas de réservations en ligne' },
  stStoryKnown: 'Votre spécialité est en ligne; votre histoire le sera d’ici un jour', stGroupsLink: 'sur votre page, nouveau lien de réservation d’ici un jour',
  basicsQ: 'Est-ce bien votre adresse, votre téléphone et votre site Web?',
  photosLead: 'Vos sorties, vos guides, vos clients qui s’amusent. Trois photos, c’est parfait.', photosNoMore: 'Non, j’ai fini les photos',
  allYearClosed: 'Nous ne partons qu’une partie de l’année', allYearClosedSub: 'Par exemple une saison d’hiver, de décembre à avril. Vous choisissez les dates.',
  hoursQ: 'Est-ce que ce sont toujours vos heures?', needOpenDayAppt: 'Indiquez au moins un jour où vous partez. Pas d’heures fixes? Touchez « Nous n’avons pas d’heures fixes » plus bas.',
  noSetHours: 'Nous n’avons pas d’heures fixes. Sorties sur réservation seulement', noSetHoursNow: 'Pas d’heures fixes. Sorties sur réservation seulement ✓',
  noSetHoursSaved: 'Vos anciennes heures de la semaine sont retirées de votre page. Elle indique « Réservez à l’avance · sorties sur réservation ».',
  tkindQ: 'Qu’offrez-vous?', tkindLead: 'Choisissez-en jusqu’à 3. Ils paraissent sur votre fiche et aident Planifier mon voyage à vous trouver.',
  tkindNeed: 'Touchez le genre d’activité que vous offrez (jusqu’à 3).', tkindMax: 'Jusqu’à 3. Touchez d’abord un choix pour le retirer.',
  tlengthQ: 'Combien de temps dure une sortie?', tlengths: { '1h': 'Environ 1 heure', '1-2h': '1 à 2 heures', '2-3h': '2 à 3 heures', half: 'Une demi-journée', full: 'Une journée complète', multi: 'Plusieurs jours' },
  tlengthNeed: 'Touchez la durée d’une sortie. Plusieurs? Choisissez celle que la plupart des gens réservent.',
  guessCheck: 'Nous l’avons choisi d’après votre page. Vérifiez-le, et touchez-en un autre s’il a changé.',
  kindsGuess: 'Nous les avons choisis d’après votre page. Vérifiez-les : touchez pour changer.', tpriceGuess: 'Nous l’avons choisi d’après votre page. Vérifiez-le, et écrivez le nouveau prix s’il a changé.',
  tpriceQ: 'Combien coûte-t-elle par personne?', tpriceLead: 'Votre prix le plus bas pour un adulte. Il paraît sur votre fiche : « À partir de X $ ».', tpriceLeadPick: 'Votre fiche indiquera « À partir de {x} ».',
  tpriceLabel: 'Prix par personne, en dollars', tpriceOver: 'Un prix de plus de {n} $ est vérifié d’abord et s’affiche d’ici un jour.', tpriceWaiting: 'Vous avez envoyé {x}. Nous le vérifions; il s’affichera d’ici un jour.',
  tprivQ: 'Sorties privées? (facultatif)', tprivLead: 'Le prix d’une sortie privée, pour tout le groupe. Laissez vide si vous n’en offrez pas.', tprivLabel: 'Sorties privées à partir de, en dollars',
  tpriceNeed: 'Écrivez votre prix par personne en dollars, par exemple 129.', tprivNeed: 'Écrivez le prix d’une sortie privée en dollars, par exemple 900, ou laissez vide.',
  tpriceSavedLive: 'Votre prix est sur votre page et votre fiche maintenant.', tpriceSavedDay: 'Nous vérifions d’abord les prix de plus de 1 000 $. Il s’affichera d’ici un jour.', tpriceCard: 'À partir de {x}',
  tbookQ: 'Comment réserve-t-on?', tbookLead: 'Votre lien de réservation ajoute un bouton Réserver à votre page.',
  bookLinkLabel: 'Lien de réservation', bookLinkEx: 'la page de réservation de votre site, ou votre page FareHarbor ou Rezdy', noBookLink: 'Nous ne prenons pas de réservations en ligne',
  bookLinkBad: 'Vérifiez le lien de réservation, par exemple vosactivites.com/reserver.',
  taheadQ: 'Faut-il réserver à l’avance?', taheadYesNo: { yes: 'Oui', no: 'Non, on peut simplement passer' }, taheadHow: 'Combien de temps à l’avance? (facultatif)',
  taheads: { same_day: 'Le jour même, c’est correct', day: 'La veille', '48h': '48 heures à l’avance', week: 'Une semaine à l’avance' },
  taheadNeed: 'Touchez combien de temps à l’avance réserver.', tbookNeed: 'Ajoutez votre lien de réservation, ou répondez à « Faut-il réserver à l’avance? ».',
  tbookSavedLink: 'Vos réponses sont sur votre page maintenant. Nous vérifions d’abord un nouveau lien de réservation, en général d’ici un jour.',
  offerQ: 'Qui peut venir?', offerLead: 'Les familles et les propriétaires de chiens le vérifient avant de réserver.',
  tageQ: 'À partir de quel âge?', tages: { all: 'Tous les âges', 5: '5+', 6: '6+', 8: '8+', 10: '10+', 12: '12+', 14: '14+', 16: '16+', 19: '19+' }, tadult: 'Les moins de 18 ans viennent avec un adulte',
  tadultAges: { 18: 'Moins de 18 ans', 19: 'Moins de 19 ans' }, tadultHows: { adult: 'viennent avec un adulte', waiver: 'un parent ou tuteur doit signer la décharge' },
  tadultRule: { adult: 'Les moins de {age} ans viennent avec un adulte', waiver: 'Les moins de {age} ans : un parent ou tuteur doit signer la décharge' },
  tageNeed: 'Touchez l’âge minimum que vous acceptez (ou Tous les âges).',
  bringQ: 'Bon à savoir', bringLead: 'Quoi apporter ou porter? Quelque chose à savoir sur la météo? Deux ou trois courtes lignes.',
  bringEx: 'Habillez-vous chaudement : nous fournissons casques et gants. Nous vous appelons si la météo annule une sortie.',
  bringNeed: 'Écrivez une ligne, ou touchez une des réponses ci-dessous.', bringNoLink: 'Gardez les liens hors de cette ligne. Votre lien de réservation a sa propre case dans Réservations.',
  storyQ: 'Parlez de vos activités aux visiteurs', storyEx: 'Une entreprise familiale depuis 1998. Petits groupes, guides d’ici, et chocolat chaud au sommet.',
  knownQ: 'Pour quoi êtes-vous reconnus?', knownLead: 'Une ligne, c’est parfait. Elle paraît en haut de « Planifiez votre visite » et sur votre fiche.', knownEx: 'Petits groupes et les plus belles vues de la vallée',
  storyKnownSaved: 'Votre spécialité est sur votre page maintenant. Votre histoire s’affichera d’ici un jour.',
  groupsQ: 'Groupes : à partir de combien de personnes doivent-ils réserver?', groupsLead: 'Touchez une taille, puis ajoutez les sorties privées ou d’équipe dans vos mots.',
  groupsEx: 'Groupes de 10 personnes ou plus : réservez à l’avance. Sorties privées jusqu’à 12 personnes', groupsLine: 'Groupes de {n} personnes ou plus : réservez à l’avance',
  quickGroups: ['Groupes de 8 personnes ou plus : réservez à l’avance', 'Groupes de 10 personnes ou plus : réservez à l’avance', 'Groupes de 12 personnes ou plus : réservez à l’avance', 'Groupes de 15 personnes ou plus : réservez à l’avance', 'Groupes de 20 personnes ou plus : réservez à l’avance'],
  groupsLineLabel: 'Votre ligne Groupes', groupsNone: 'Nous ne pouvons pas accueillir de grands groupes', groupsNeed: 'Touchez une taille ou écrivez une ligne, ou touchez « Nous ne pouvons pas accueillir de grands groupes ».',
  groupsNoLink: 'Gardez les liens hors de la ligne Groupes. Votre lien de réservation a sa propre case plus bas.', groupsSavedLink: 'Votre ligne Groupes est sur votre page maintenant. Nous vérifions d’abord un nouveau lien de réservation, en général d’ici un jour.',
  socialQ: 'Instagram et Facebook', socialLead: 'Remplissez ceux que vous avez. Votre page y mène.', socialNeed: 'Écrivez votre Instagram ou votre Facebook, ou touchez une réponse sous chacun.',
  hoursSavedNow: '✓ Vos heures sont enregistrées.', hoursSentNow: '✓ Vos heures sont envoyées.', igLead: 'Écrivez votre nom Instagram, comme @vosactivites.',
  doorQ: 'Où vous rejoint-on?', doorLead: 'Le bureau, le quai, le départ du sentier : là où les gens se présentent. Une photo, prise sur place, y mène les visiteurs directement.',
  doorHere: 'Êtes-vous à votre point de rencontre en ce moment?', mapFailQ: 'Envoyez une photo de votre point de rencontre',
  doorPhotoQ: 'Prenez une photo de votre point de rencontre', doorPhotoLead: 'Placez-vous là où l’on vous rejoint, avec votre enseigne ou votre véhicule dans la photo si possible. Votre appareil vous demandera de partager votre position, pour que les visiteurs obtiennent l’itinéraire jusqu’ici.',
};
// Good to know quick answers (what to bring, the weather), and the Groups line's quick answers. Presets: the page shows
// each in its own language (server.js presetAnswerMap pairs them by place).
en.tour.quick = Object.assign({}, en.quick, {
  good_to_know: ['Dress for the weather', 'Bring water and sunscreen', 'Wear closed-toe shoes', 'We supply the gear', 'Trips run rain or shine', 'We call you if the weather cancels a trip', 'Hotel pickup available'],
  groups: ['Private tours available', 'Team outings on request', 'Call ahead for 10 or more'],
});
fr.tour.quick = Object.assign({}, fr.quick, {
  good_to_know: ['Habillez-vous selon la météo', 'Apportez de l’eau et de la crème solaire', 'Portez des chaussures fermées', 'Nous fournissons l’équipement', 'Nous partons beau temps, mauvais temps', 'Nous vous appelons si la météo annule une sortie', 'Navette depuis l’hôtel offerte'],
  groups: ['Sorties privées offertes', 'Sorties d’équipe sur demande', 'Appelez à l’avance pour 10 personnes ou plus'],
});
// Tour test 1 (Whistler, 2026-11-16). "Your tours and prices" (Dayton approved): the menu feature (a photo, a file or a
// link, typed up for them) is a tour's first optional screen, and every word of it says "tours and prices" / « visites et
// tarifs », never menu (the brewery tap list's way: the words are laid over the menu step's own). The rest are the test's
// wording fixes: the hours editor without lunch, dinner and after-midnight words, the dogs line without a patio, the
// research note on Good to know, the price box hint, and the French table.
Object.assign(en.tour, {
  labels: Object.assign({}, en.tour.labels, { menu: 'Your tours and prices' }),
  menuQ: 'How should we add your tours and prices?', menuLead: 'Your trips and what each one costs. A photo of your rates sheet or a link to your prices page is perfect. It’s optional.',
  snap: 'Take a photo of your rates sheet', snapSub: 'Or your brochure, one page at a time', upload: 'Upload your price list', uploadSub: 'A file or photos from your phone or computer',
  web: 'My tours and prices are on my website', menuSocial: 'My tours and prices are on Facebook or Instagram',
  emailQ: 'Email your tours and prices to us', emailLead: 'Send a photo or a file of your price list. Put “{name}” in the subject.', mailSubject: 'Tours and prices for {name}',
  menuSentEmail: '✓ You said you’ll email your tours and prices.', menuNote: 'Sent from the easy setup. Please add our tours and prices to our page.',
  menuSentQ: 'Your tours and prices are sent ✓', menuNewer: 'Want to send a newer list?', menuSent: '✓ Your tours and prices are sent.',
  webQ: 'Is this where your tours and prices are?', webLead: 'We filled in your website’s address. If your prices have their own page, type its name after the last /, like /rates.',
  webQEmpty: 'Where are your tours and prices online?', webLeadEmpty: 'Type the address of the page your prices are on.', webLabel: 'Prices page web address',
  webEmpty: 'Please type the address of your prices page, like www.yourtours.com/rates.',
  upQ: 'Upload your price list', upQSome: 'Your price list', upLead: 'Pick the file your tours and prices are in. A file or photos both work.', upPick: 'Choose my price list file', sendMenu: 'Send my tours and prices',
  camQ: 'Snap your rates sheet', camLead: 'Hold your phone over the rates sheet so the whole page fits.', page: 'Price list page {n}',
  menuSocialQ: 'Where are your tours and prices?', menuSocialLead: 'Paste the link to your Facebook or Instagram page or post with your prices. Or type the page name and we’ll find it.',
  menuSocialNote: 'Our tours and prices are on our Facebook or Instagram page: “{name}”. Please find them and add them as our prices link.',
  savedMenuSocialName: 'We’ll find your tours and prices on that page and add them within a day.',
  helpTail: 'Photos, your tours and prices and your description show on your page within a day. So does a new address or website, if you changed it. A new phone number and everything else is on your page right away.',
  // The price box: several trips or two seasons' prices go in "Your tours and prices".
  tpriceMore: 'Several trips, or a winter and a summer price? Put the lowest here. All of them go in “Your tours and prices”, the first of the extra details.',
  // The hours editor: departures, not lunch and dinner; nothing after midnight.
  addSecond: '+ Add a second time (only if you close in between)', twoTimesMax: 'Up to two times a day.',
  departHint: 'Departures at set times? Set one time from your first departure to when the last trip gets back (like 9 AM – 5 PM), and list the departure times in Your tours and prices.',
  noDogsSub: 'Not on any trip', noDogsSubInside: 'Not on any trip',
  bringGuess: 'We found this online. Check it. Answers you tap below are added after it.',
});
Object.assign(fr.tour, {
  labels: Object.assign({}, fr.tour.labels, { menu: 'Vos sorties et tarifs', hours: 'Vos heures et votre saison' }),
  menuQ: 'Comment ajouter vos sorties et tarifs?', menuLead: 'Vos sorties et le prix de chacune. Une photo de votre grille tarifaire ou un lien vers votre page de prix, c’est parfait. C’est facultatif.',
  snap: 'Photographier votre grille tarifaire', snapSub: 'Ou votre brochure, une page à la fois', upload: 'Téléverser votre liste de prix', uploadSub: 'Un fichier ou des photos de votre téléphone ou ordinateur',
  web: 'Mes sorties et tarifs sont sur mon site Web', menuSocial: 'Mes sorties et tarifs sont sur Facebook ou Instagram',
  emailQ: 'Envoyez-nous vos sorties et tarifs par courriel', emailLead: 'Envoyez une photo ou un fichier de votre liste de prix. Indiquez « {name} » dans l’objet.', mailSubject: 'Sorties et tarifs de {name}',
  menuSentEmail: '✓ Vous avez dit que vous enverrez vos sorties et tarifs par courriel.', menuNote: 'Envoyé depuis la configuration simple. Merci d’ajouter nos sorties et tarifs à notre page.',
  menuSentQ: 'Vos sorties et tarifs sont envoyés ✓', menuNewer: 'Voulez-vous envoyer une liste plus récente?', menuSent: '✓ Vos sorties et tarifs sont envoyés.',
  webQ: 'Vos sorties et tarifs sont-ils à cette adresse?', webLead: 'Nous avons inscrit l’adresse de votre site Web. Si vos prix ont leur propre page, tapez son nom après le dernier /, comme /tarifs.',
  webQEmpty: 'Où sont vos sorties et tarifs en ligne?', webLeadEmpty: 'Tapez l’adresse de la page où se trouvent vos prix.', webLabel: 'Adresse Web de la page des prix',
  webEmpty: 'Écrivez l’adresse de votre page de prix, comme www.vosactivites.com/tarifs.',
  upQ: 'Téléversez votre liste de prix', upQSome: 'Votre liste de prix', upLead: 'Choisissez le fichier de vos sorties et tarifs. Un fichier ou des photos, les deux fonctionnent.', upPick: 'Choisir le fichier de ma liste de prix', sendMenu: 'Envoyer mes sorties et tarifs',
  camQ: 'Photographiez votre grille tarifaire', camLead: 'Tenez votre téléphone au-dessus de la grille tarifaire pour que toute la page soit visible.', page: 'Page {n} de la liste de prix',
  menuSocialQ: 'Où sont vos sorties et tarifs?', menuSocialLead: 'Collez le lien de votre page ou publication Facebook ou Instagram avec vos prix. Ou tapez le nom de la page et nous la trouverons.',
  menuSocialNote: 'Nos sorties et tarifs sont sur notre page Facebook ou Instagram : « {name} ». Merci de les trouver et de les ajouter comme lien de nos prix.',
  savedMenuSocialName: 'Nous trouverons vos sorties et tarifs sur cette page et les ajouterons d’ici un jour.',
  helpTail: 'Les photos, vos sorties et tarifs et votre description s’affichent d’ici un jour, tout comme une nouvelle adresse ou un nouveau site Web si vous les avez modifiés. Un nouveau numéro de téléphone et tout le reste sont en ligne tout de suite.',
  tpriceMore: 'Plusieurs sorties, ou un prix d’hiver et un prix d’été? Inscrivez le plus bas ici. Tous vont dans « Vos sorties et tarifs », le premier des détails facultatifs.',
  addSecond: '+ Ajouter une deuxième plage (seulement si vous fermez entre les deux)', twoTimesMax: 'Jusqu’à deux plages par jour.',
  departHint: 'Des départs à heures fixes? Indiquez une seule plage, de votre premier départ jusqu’au retour de la dernière sortie (comme 9 h – 17 h), et nommez les heures de départ dans Vos sorties et tarifs.',
  noDogsSub: 'Sur aucune sortie', noDogsSubInside: 'Sur aucune sortie',
  bringGuess: 'Nous avons trouvé ceci en ligne. Vérifiez-le. Les réponses touchées ci-dessous s’ajoutent après.',
  // The French wording table (tour test 1).
  allYearClosed: 'Nous offrons des sorties une partie de l’année seulement',
  tpriceQ: 'Combien coûte une sortie par personne?',
  knownQ: 'Pour quoi êtes-vous connus?',
});

// Tour test 2 (Whistler, 2026-11-16; Marc-André, French, by booking only, summer-only rafting). The season question on the
// by-booking path (asked right after "by booking only", without hours words), the Good to know counter, and the French
// wording table: « sorties » for a tour's trips everywhere (« Vos sorties et tarifs », « Sorties privées »; the category
// keeps its name, « Visites et expériences »), the photos and Part 2 titles, the meeting photo's permission line.
// The quick answers reworded here keep their old wording readable (quickOld: a line saved with it still pairs up).
Object.assign(en.tour, {
  yearNoSetQ: 'Do you run trips all year?', yearNoSetLead: 'If you only run for a season, like May to September, tap it and pick your dates.',
  yearNoSetYes: 'Yes, all year', yearNoSetKeep: 'Yes, that’s my season', yearNoSetChange: 'Change my season dates',
  openQ: 'When do you run each year?', openLead: 'Your first and last day of the season. Outside these dates your page says “Closed for the season”, and when you start again.',
  openFrom: 'First day', openTo: 'Last day', allYearBtn: 'We run all year',
  countOf: '{n} / {max}', countFull: 'That’s the limit ({max} characters). Shorten a line to add more.',
  // Tour test 13: text past the limit, kept to its last full sentence (Save again to keep it).
  countOver: '{n} / {max}: {d} over. When you save, we keep it to the last full sentence.',
  fitRest: 'That was over {max} characters, so we kept it to the last full sentence. Left out: “{rest}”. Tap Save again to keep it as it is now.',
  trimResearch: 'To fit your answers in, we took out part of the line we found online: “{rest}”. Your own taps and words stay.',
  fitRestTour: 'That was over {max} characters, so we kept it to the last full sentence. Left out: “{rest}”. Put the rest in a tour’s description (in Your tours and prices) or under Groups. Tap Save again to keep it as it is now.',
  quickOld: { good_to_know: ['Hotel pickup available'], groups: ['Private tours available'] },
  doorRights: 'I took this photo or have permission to share it, and Okanagan Roam may show it to help visitors find your meeting spot.',
});
Object.assign(fr.tour, {
  yearNoSetQ: 'Offrez-vous des sorties toute l’année?', yearNoSetLead: 'Si vous partez seulement une saison, par exemple de mai à septembre, touchez ce choix et indiquez vos dates.',
  yearNoSetYes: 'Oui, toute l’année', yearNoSetKeep: 'Oui, c’est ma saison', yearNoSetChange: 'Modifier les dates de ma saison',
  openQ: 'Quand offrez-vous des sorties chaque année?', openLead: 'Le premier et le dernier jour de votre saison. En dehors de ces dates, votre page indique « Fermé pour la saison » et la date de reprise.',
  openFrom: 'Premier jour', openTo: 'Dernier jour', allYearBtn: 'Nous offrons des sorties toute l’année',
  countOf: '{n} / {max}', countFull: 'C’est la limite ({max} caractères). Raccourcissez une ligne pour en ajouter.',
  countOver: '{n} / {max} : {d} de trop. À l’enregistrement, nous gardons jusqu’à la dernière phrase complète.',
  fitRest: 'Ça dépassait {max} caractères, alors nous avons gardé jusqu’à la dernière phrase complète. Laissé de côté : « {rest} ». Touchez Enregistrer de nouveau pour le garder ainsi.',
  trimResearch: 'Pour faire place à vos réponses, nous avons retiré une partie de la ligne trouvée en ligne : « {rest} ». Vos réponses et vos mots restent.',
  fitRestTour: 'Ça dépassait {max} caractères, alors nous avons gardé jusqu’à la dernière phrase complète. Laissé de côté : « {rest} ». Mettez le reste dans la description d’une sortie (dans Vos sorties et tarifs) ou sous Groupes. Touchez Enregistrer de nouveau pour le garder ainsi.',
  quickOld: { good_to_know: ['Cueillette à l’hôtel offerte'], groups: ['Visites privées offertes'] },
  photosQ: 'Ajoutez des photos de vos sorties', moreQ: 'Plus de détails sur votre entreprise',
  doorRights: 'J’ai pris cette photo ou j’ai la permission de la partager, et Okanagan Roam peut l’afficher pour aider les visiteurs à trouver votre point de rencontre.',
});
// Tour test 3 (Whistler, 2026-11-17; Karen, an office manager, a year-round helicopter company with set hours): the wording
// table (photos, Part 2 and the meeting pin say trips, tours and meeting spot), "Up to 1 hour", the per-person price note
// (the limit comes from the page's config: {n}), the held price said right after saving ({x}), and the price nudge.
Object.assign(en.tour, {
  photosQ: 'Add photos of your trips',
  knownGuess: 'We found this online. Check it, and change any words that aren’t right.', storyLabel: 'About your tours',
  moreOpt: 'Add more about your tours', moreQ: 'More about your tours', moreProg: 'More about your tours · {n} of {total} done',
  // Port of whistlerroam #184: the line under the % on the finish screen said "your place" beside "Add more about your tours".
  pctRaise: 'Add more about your tours to raise it.',
  pinQ: 'Is the pin on your meeting spot?', pinLead: 'If not, drag it to your meeting spot.', noGps: 'We couldn’t get your location. Drag the pin to your meeting spot.',
  needPin: 'Please wait for the map, or drag the pin to your meeting spot.',
  tlengths: { '1h': 'Up to 1 hour', '1-2h': '1 to 2 hours', '2-3h': '2 to 3 hours', half: 'Half a day', full: 'A full day', multi: 'Several days' },
  tlengthNeed: 'Please tap how long a trip takes. More than one? Pick your shortest.',
  tpriceOver: 'A price per person over {n} is checked first and shows within a day.',
  tpriceSavedDay: 'We’re checking {x}. A price per person over {n} is checked first; it shows within a day.',
  tpriceNeed: 'Just the number, like 189.', tprivNeed: 'Just the number, like 900, or leave it empty.',
  tprivLead: 'The price for a private trip, for the whole group. It shows on your page right away. Leave it empty if you don’t run them.',
});
Object.assign(fr.tour, {
  knownGuess: 'Nous avons trouvé ceci en ligne. Vérifiez-le et changez les mots qui ne conviennent pas.', storyLabel: 'À propos de vos sorties',
  pinQ: 'L’épingle est-elle sur votre point de rencontre?', pinLead: 'Sinon, glissez-la jusqu’à votre point de rencontre.', noGps: 'Impossible d’obtenir votre position. Glissez l’épingle jusqu’à votre point de rencontre.',
  needPin: 'Attendez la carte, ou glissez l’épingle jusqu’à votre point de rencontre.',
  tlengths: { '1h': 'Jusqu’à 1 heure', '1-2h': '1 à 2 heures', '2-3h': '2 à 3 heures', half: 'Une demi-journée', full: 'Une journée complète', multi: 'Plusieurs jours' },
  tlengthNeed: 'Touchez la durée d’une sortie. Plus d’une? Choisissez la plus courte.',
  tpriceOver: 'Un prix par personne de plus de {n} est vérifié d’abord et s’affiche d’ici un jour.',
  tpriceSavedDay: 'Nous vérifions {x}. Un prix par personne de plus de {n} est vérifié d’abord; il s’affiche d’ici un jour.',
  tpriceNeed: 'Seulement le chiffre, par exemple 189.', tprivNeed: 'Seulement le chiffre, par exemple 900, ou laissez vide.',
  tprivLead: 'Le prix d’une sortie privée, pour tout le groupe. Il s’affiche sur votre page tout de suite. Laissez vide si vous n’en offrez pas.',
});
// Every type with "by appointment / by booking only": the weekly hours are kept when that is tapped and come back with
// "Add my hours". And the year screen, once other hours are stored, says what its last button does.
Object.assign(en, {
  hoursBack: 'We put back the hours you had before. Check them, then save.',
  allYearSame: 'Same hours all year (removes your other hours)',
  yearAllDropLead: 'Your page also has other hours {span}. “Same hours all year” removes them.',
});
Object.assign(fr, {
  hoursBack: 'Nous avons remis les heures que vous aviez. Vérifiez-les, puis enregistrez.',
  allYearSame: 'Mêmes heures toute l’année (retire vos autres heures)',
  yearAllDropLead: 'Votre page a aussi d’autres heures {span}. Avec «\u202fMêmes heures toute l’année\u202f», elles sont retirées.',
});
// The same season question for a winery or a distillery that is by appointment only (it had the same hole).
Object.assign(en, {
  yearNoSetQ: 'Do you take appointments all year?', yearNoSetLead: 'If you close for part of the year, tap it and pick your dates.',
  yearNoSetYes: 'Yes, all year', yearNoSetKeep: 'Yes, those are my dates', yearNoSetChange: 'Change my dates',
});
Object.assign(fr, {
  yearNoSetQ: 'Recevez-vous sur rendez-vous toute l’année?', yearNoSetLead: 'Si vous fermez une partie de l’année, touchez ce choix et indiquez vos dates.',
  yearNoSetYes: 'Oui, toute l’année', yearNoSetKeep: 'Oui, ce sont mes dates', yearNoSetChange: 'Modifier mes dates',
});
// Tour test 4 (Whistler fresh eyes, Dev, 2026-11-17): a free or by-donation tour is typed in the same price box (Dayton
// approved: "free", "0", "by donation", « gratuit », « contribution volontaire »); the dogs follow-up in trip words (no
// patio, inside or water bowls); "Check them, then tap Next."; "Address or meeting point".
Object.assign(en.tour, {
  tpriceLead: 'Your lowest paid price for one adult. It shows on your card as “From $X”.',
  tpriceLeadFree: 'Your card will say “Free”.', tpriceFreeTip: 'Free or by donation? Type free.',
  tpriceFreeHint: 'Your page says by donation. Type free if that’s right.',
  tpriceNeed: 'Just the number, like 189. Free or by donation? Type free.',
  tpriceSavedFree: 'Your page and your card say “Free” now.', tfreeCard: 'Free', tfreeWords: { free: 'Free', donation: 'By donation' },
  dogQ: 'Which trips can dogs join?', dogEx: 'Dogs on a leash welcome on our walks, not on the food tour.',
  // Tour test 15 (Dayton, 2026-11-18): the business address; guests get the meeting spot when they book.
  streetLabel: 'Address (your office or main spot)',
  // The chip's words as she taps them ("On some trips (say which)"); the box gets the quick answer itself ("On some trips").
  dogChipLabels: ['On every trip', 'On some trips (say which)', 'On a leash'],
  // The page's sentences for the first two chips (server.js dogsChipSentences).
  quickDogsFull: ['Dogs welcome on every trip', 'Dogs welcome on some trips'],
});
en.tour.quick = Object.assign({}, en.tour.quick, { dogs: ['On every trip', 'On some trips', 'On a leash'] });
fr.tour.quick = Object.assign({}, fr.tour.quick, { dogs: ['À toutes les sorties', 'À certaines sorties', 'En laisse'] });
Object.assign(fr.tour, {
  tpriceLead: 'Votre prix payant le plus bas pour un adulte. Il paraît sur votre fiche : « À partir de X $ ».',
  tpriceLeadFree: 'Votre fiche indiquera « Gratuit ».', tpriceFreeTip: 'Gratuit ou contribution volontaire? Écrivez gratuit.',
  tpriceFreeHint: 'Votre page parle d’une contribution volontaire. Écrivez gratuit si c’est exact.',
  tpriceNeed: 'Seulement le chiffre, par exemple 189. Gratuit ou contribution volontaire? Écrivez gratuit.',
  tpriceSavedFree: 'Votre page et votre fiche indiquent « Gratuit » maintenant.', tfreeCard: 'Gratuit', tfreeWords: { free: 'Gratuit', donation: 'Contribution volontaire' },
  dogQ: 'À quelles sorties les chiens peuvent-ils venir?', dogEx: 'Chiens en laisse bienvenus à nos marches, pas à la visite gourmande.',
  streetLabel: 'Adresse (votre bureau ou point principal)',
  dogChipLabels: ['À toutes les sorties', 'À certaines sorties (dites lesquelles)', 'En laisse'],
  quickDogsFull: ['Chiens bienvenus à toutes les sorties', 'Chiens bienvenus à certaines sorties'],
});
// Tour test 5 (Whistler fresh eyes, Rob, 2026-11-17): a per-boat price is never saved as a price per person ("650 per
// boat" read as $650 a person, "2 hrs $95pp" as $2). The box says why and offers the Private tours box; the lead says "a person".
Object.assign(en.tour, {
  tpriceLeadPick: 'Your card will say “From {x} a person”.',
  tpriceGroup: 'Priced per boat, per group or per lesson? Put it in Private tours below.',
  tpriceGroupMove: 'Put {x} in Private tours', tpriceGroupMoved: 'Moved to Private tours. Now type a price for one person, like 95.',
  tpriceHours: 'That starts with a trip length. Type just the price, like 95.',
  tpriceOne: 'One price here: your lowest for one person, like 95. Other prices and extras go in “Your tours and prices”.',
  tpriceWords: 'We read the price but not the words after it. Type just the number, like 189, or “189 per person”.',
  tpriceLesson: 'A price per lesson for your group? Put it in Private tours',
  tprivQLessons: 'Private lessons? (optional)', tprivLabelLessons: 'Private lessons from, in dollars',
  runOn: 'Two sentences may have run together here: “{x}”. Check the line and tap Save, or tap Save again to keep it.',
  splitWord: 'Did you mean “{word}”? We see “{said}”, which a phone keyboard often splits in two. Fix it in the box and tap Save, or tap Save again to keep it.',
  tpriceMore: 'Several trips, or a winter and a summer price? Put the lowest here. All of them go in “Your tours and prices”, the first of the extra details. Priced per boat, per group or per lesson? Use Private tours below.',
});
Object.assign(fr.tour, {
  tpriceLeadPick: 'Votre fiche indiquera « À partir de {x} par personne ».',
  tpriceGroup: 'Un prix par bateau, par groupe ou par cours? Mettez-le dans Sorties privées, plus bas.',
  tpriceGroupMove: 'Mettre {x} dans Sorties privées', tpriceGroupMoved: 'Déplacé dans Sorties privées. Écrivez maintenant un prix pour une personne, par exemple 95.',
  tpriceHours: 'Ça commence par une durée. Écrivez seulement le prix, par exemple 95.',
  tpriceOne: 'Un seul prix ici : votre plus bas pour une personne, par exemple 95. Les autres prix et les extras vont dans « Vos sorties et tarifs ».',
  tpriceWords: 'Nous lisons le prix, mais pas les mots qui suivent. Écrivez seulement le chiffre, par exemple 189, ou « 189 par personne ».',
  tpriceLesson: 'Un prix par cours pour votre groupe? Mettez-le dans Sorties privées',
  tprivQLessons: 'Cours privés? (facultatif)', tprivLabelLessons: 'Cours privés à partir de, en dollars',
  runOn: 'Deux phrases semblent collées ici : « {x} ». Vérifiez la ligne et touchez Enregistrer, ou touchez Enregistrer de nouveau pour la garder.',
  splitWord: 'Vouliez-vous dire « {word} »? Nous voyons « {said} », qu’un clavier de téléphone sépare souvent en deux. Corrigez-le dans la case et touchez Enregistrer, ou touchez Enregistrer de nouveau pour le garder.',
  tpriceMore: 'Plusieurs sorties, ou un prix d’hiver et un prix d’été? Inscrivez le plus bas ici. Tous vont dans « Vos sorties et tarifs », le premier des détails facultatifs. Un prix par bateau, par groupe ou par cours? Utilisez Sorties privées, plus bas.',
});
// Tour test 5: by-booking tours' Groups question (everyone books), the meeting-spot examples with a dock or marina.
Object.assign(en.tour, {
  groupsQBooked: 'Groups and private bookings: how big can a group be?', groupsLeadBooked: 'Tap the most people you take, then add private trips or team outings in your own words.',
  groupsLineBooked: 'Groups of up to {n}', groupsChipBooked: 'Up to {n}',
  doorPhotoLead: 'Stand where people meet you (the dock or marina, the trailhead, the office), with your sign, boat or vehicle in the picture if you can. Your device will ask to share your location, so visitors get directions to this spot.',
});
Object.assign(fr.tour, {
  groupsQBooked: 'Groupes et réservations privées : quelle taille peut avoir un groupe?', groupsLeadBooked: 'Touchez le plus grand nombre de personnes que vous prenez, puis ajoutez les sorties privées ou d’équipe dans vos mots.',
  groupsLineBooked: 'Groupes jusqu’à {n} personnes', groupsChipBooked: 'Jusqu’à {n}',
  doorPhotoLead: 'Placez-vous là où l’on vous rejoint (le quai ou la marina, le départ du sentier, le bureau), avec votre enseigne, votre bateau ou votre véhicule dans la photo si possible. Votre appareil vous demandera de partager votre position, pour que les visiteurs obtiennent l’itinéraire jusqu’à ce point.',
});
// All types: a line of the owner's that the page folds under "More" says so after the save.
Object.assign(en, { hoursBack: 'We put back the hours you had before. Check them, then tap Next.', foldedMore: 'Look for it under “More” in your Plan your visit box.' });
Object.assign(fr, { hoursBack: 'Nous avons remis les heures que vous aviez. Vérifiez-les, puis touchez Suivant.', foldedMore: 'Elle se trouve sous « Plus » dans l’encadré Planifiez votre visite.' });
// Tour test 6 (Whistler fresh eyes, Sophie-Anne, 2026-11-17): a price per bike, per rental or per hour is never saved as
// a price per person. The box says where it goes (Your tours and prices) with a button that opens it; per boat / per
// group still goes to Private tours. The hint under the box names both cases.
Object.assign(en.tour, {
  tpriceUnit: 'Priced per bike or per rental? Put your lowest per-person trip price here; list the per-bike price in Your tours and prices.',
  tpriceUnitRentals: 'Rentals only? Put your lowest rental price here (just the number, like 69), and say “per bike” in Your tours and prices.',
  tpriceUnitGo: 'Open Your tours and prices', tpriceUnitBack: 'Back to your price',
  tpriceMore: 'Several trips, or a winter and a summer price? Put the lowest here. All of them go in “Your tours and prices”, the first of the extra details. Priced per boat, per group or per lesson? Use Private tours below. Priced per bike or per rental? Put it in Your tours and prices.',
  tpriceLeadPickUnit: 'Your card will say “From {x}”.',
});
Object.assign(fr.tour, {
  tpriceUnit: 'Prix par vélo ou par location? Mettez votre prix le plus bas par personne ici; le prix par vélo va dans Vos sorties et tarifs.',
  tpriceUnitRentals: 'Seulement de la location? Mettez votre prix de location le plus bas ici (seulement le chiffre, par exemple 69), et écrivez « par vélo » dans Vos sorties et tarifs.',
  tpriceUnitGo: 'Ouvrir Vos sorties et tarifs', tpriceUnitBack: 'Retour à votre prix',
  tpriceMore: 'Plusieurs sorties, ou un prix d’hiver et un prix d’été? Inscrivez le plus bas ici. Tous vont dans « Vos sorties et tarifs », le premier des détails facultatifs. Un prix par bateau, par groupe ou par cours? Utilisez Sorties privées, plus bas. Un prix par vélo ou par location? Mettez-le dans Vos sorties et tarifs.',
  tpriceLeadPickUnit: 'Votre fiche indiquera « À partir de {x} ».',
});
Object.assign(en.tour, { doorPhotoLeadLand: 'Stand where people meet you (the office, the trailhead, the start of the course), with your sign or vehicle in the picture if you can. Your device will ask to share your location, so visitors get directions to this spot.' });
Object.assign(fr.tour, { doorPhotoLeadLand: 'Placez-vous là où l’on vous rejoint (le bureau, le départ du sentier, le début du parcours), avec votre enseigne ou votre véhicule dans la photo si possible. Votre appareil vous demandera de partager votre position, pour que les visiteurs obtiennent l’itinéraire jusqu’à ce point.' });
// Tour test 6 (Whistler fresh eyes, 2026-11-17): the finish screen names the French-only lines, with one tap to add the
// English version on the edit page; the French Known for screen says the English research line goes when hers is French.
Object.assign(en, {
  frLineNames: { known_for: 'Known for', good_to_know: 'Good to know', groups: 'Groups', dogs: 'Dogs', dietary: 'Dietary', reservations: 'Reservations', takeout: 'Takeout', menu: 'Menu' },
  frOnlyNamed: 'In French only, so on your French page only: {list}.', frOnlyAddEn: 'Add the English version',
});
Object.assign(fr, {
  frLineNames: { known_for: 'Connu pour', good_to_know: 'Bon à savoir', groups: 'Groupes', dogs: 'Chiens', dietary: 'Note alimentaire', reservations: 'Réservations', takeout: 'À emporter', menu: 'Menu' },
  frOnlyNamed: '{list} : en français seulement, donc sur votre page française seulement.', frOnlyAddEn: 'Ajouter la version anglaise',
  knownFrDropsEn: 'Si vous l’écrivez en français, cette ligne en anglais quitte votre page anglaise : ajoutez-en une en anglais sur votre page de modification.',
  // Sport test 11: indoor and sport places (their English is queued for them).
  knownFrKeepsEn: 'Votre page anglaise garde cette ligne en anglais jusqu’à ce que nous écrivions la version anglaise de la vôtre (habituellement d’ici un jour).',
  frOnlyQueued: '{list} : écrit en français. Nous écrivons la version anglaise pour votre page anglaise, habituellement d’ici un jour.',
});
Object.assign(en, { frOnlyQueued: 'Written in French: {list}. We write the English for your English page, usually within a day.' });
// Tour test 7 (Whistler fresh eyes, Erik, a mountain guide, 2026-11-17): a day rate ("$750/day") is a price for the
// group (Private tours, with the move button); "1450 for 3 days" is a trip length, not a group count; a bare hourly
// rate goes in Your tours and prices. The private box takes a day rate and says so.
Object.assign(en.tour, {
  tpriceFirst: 'Second-jump or combo prices? Add them in Your tours and prices.',
  tpriceDay: 'A day rate for your group? Put it in Private tours below, and your lowest price for one person here.',
  tpriceLength: 'That’s a trip length. Type just the price for one person, like 1450, and list each trip in Your tours and prices.',
  tpriceHourly: 'An hourly rate? Type your lowest price for one person here, and list hourly rates in Your tours and prices.',
  tprivLead: 'The price for a private trip or a guiding day, for the whole group: a day rate is fine here. It shows on your page right away. Leave it empty if you don’t run them.',
  tprivNeed: 'Just the number, like 750. Say “a day, up to 4” in Your tours and prices.',
  menuSentToast: '✓ Your tours and prices are sent. We check them first, then add them to your page within a day.',
  twoSeasonHint: 'Two seasons with a break? Make one season from the first day to the last, then add the break below and tick Every year.',
});
Object.assign(fr.tour, {
  tpriceFirst: 'Un deuxième saut ou un forfait combiné? Ajoutez-les dans Vos sorties et tarifs.',
  tpriceDay: 'Un tarif à la journée pour votre groupe? Mettez-le dans Sorties privées, plus bas, et votre prix le plus bas pour une personne ici.',
  tpriceLength: 'Ça, c’est une durée. Écrivez seulement le prix pour une personne, par exemple 1450, et inscrivez chaque sortie dans Vos sorties et tarifs.',
  tpriceHourly: 'Un tarif à l’heure? Écrivez votre prix le plus bas pour une personne ici, et inscrivez les tarifs à l’heure dans Vos sorties et tarifs.',
  tprivLead: 'Le prix d’une sortie privée ou d’une journée de guide, pour tout le groupe : un tarif à la journée convient ici. Il s’affiche sur votre page tout de suite. Laissez vide si vous n’en offrez pas.',
  tprivNeed: 'Seulement le chiffre, par exemple 750. Écrivez « par jour, jusqu’à 4 » dans Vos sorties et tarifs.',
  menuSentToast: '✓ Vos sorties et tarifs sont envoyés. Nous les vérifions d’abord, puis les ajoutons à votre page d’ici un jour.',
  twoSeasonHint: 'Deux saisons avec une pause? Faites une seule saison du premier au dernier jour, puis ajoutez la pause plus bas et cochez Chaque année.',
});
// Tour test 8 (Whistler fresh eyes, Linda, a dog-sledding and summer kennel-visit business, 2026-11-17): the dogs
// answers say guests' dogs (she read "Dogs can come along" as her sled dogs and kept it ticked); a Dogs line that says
// guests can't bring one points to "No guests’ dogs"; the per-sled price nudge; the closure inside the season; the French
// description left from our research.
Object.assign(en.tour, {
  noDogs: 'No guests’ dogs', noDogsSub: 'Guests can’t bring their dog on any trip', noDogsSubInside: 'Guests can’t bring their dog on any trip',
  offerLeadOwnDogs: 'Families check this before they book. Dogs here means guests’ own dogs, not yours.',
  dogLineNo: 'That says guests can’t bring their dog. Tap “No guests’ dogs” instead, so your page says No dogs.', dogLineNoGo: 'No guests’ dogs',
  dogLineNoDone: 'We picked “No guests’ dogs” for you. Tap Save these to keep it.',
  tpriceVehicle: 'Priced per sled, boat or vehicle? List it in Your tours and prices, like “Sled ride: $349 per sled (2 adults)”. Here, put your lowest price for one person.',
});
Object.assign(fr.tour, {
  noDogs: 'Pas de chiens des clients', noDogsSub: 'Les clients ne peuvent amener leur chien à aucune sortie', noDogsSubInside: 'Les clients ne peuvent amener leur chien à aucune sortie',
  offerLeadOwnDogs: 'Les familles le vérifient avant de réserver. Les chiens, ici, ce sont ceux des clients, pas les vôtres.',
  dogLineNo: 'Cette ligne dit que les clients ne peuvent pas amener leur chien. Touchez plutôt « Pas de chiens des clients », pour que votre page indique Pas de chiens.', dogLineNoGo: 'Pas de chiens des clients',
  dogLineNoDone: 'Nous avons choisi « Pas de chiens des clients » pour vous. Touchez Enregistrer pour le garder.',
  tpriceVehicle: 'Un prix par traîneau, par bateau ou par véhicule? Inscrivez-le dans Vos sorties et tarifs, comme « Balade en traîneau : 349 $ par traîneau (2 adultes) ». Ici, mettez votre prix le plus bas pour une personne.',
});
// Tour test 8: a closure that covers much of the open season (every type with a season).
Object.assign(en, { closeInside: 'Those dates close you {a} – {b}, inside your season. Is that right?', closeInsideKeep: 'Yes, that’s right', closeInsideFix: 'Fix the dates' });
Object.assign(fr, { closeInside: 'Ces dates vous ferment du {a} au {b}, en pleine saison. Est-ce exact?', closeInsideKeep: 'Oui, c’est exact', closeInsideFix: 'Corriger les dates' });
// Tour test 8: the French description still research's after her English story (every type; English pages only).
Object.assign(en, { frDescOld: 'Your French description is the old one from our research:', frDescGo: 'update it?' });
Object.assign(fr, { frDescOld: 'Votre description en français est l’ancienne, tirée de nos recherches :', frDescGo: 'la mettre à jour?' });
// Tour test 9 (Whistler fresh eyes, Tanis, an Indigenous-owned cultural tour business, 2026-11-18): the French story
// screen's English lead, the "21+ or whole classes" group size, "Type them in myself" on Your tours and prices, the
// closure ✕ that names its dates, the photo lead for cultural tours, and the official holiday names.
Object.assign(en, { frDescEnLead: 'Not a French speaker? Paste your English story, or tap Leave it to us.', frDescLeave: 'Leave it to us', closeRemove: 'Remove {x}' });
// (The French setup shows the English words, passed as SETUP_CFG.frDescEn; these French ones are the key's twins.)
Object.assign(fr, { frDescEnLead: 'Vous ne parlez pas français? Collez votre histoire en anglais, ou touchez Laissez-nous faire.', frDescLeave: 'Laissez-nous faire', closeRemove: 'Retirer {x}' });
Object.assign(en.holidays, { truth: 'National Day for Truth and Reconciliation', indigenous: 'National Indigenous Peoples Day' });
Object.assign(fr.holidays, { truth: 'Journée nationale de la vérité et de la réconciliation', indigenous: 'Journée nationale des peuples autochtones' });
Object.assign(en.tour, {
  groupsChipBig: '21+ or whole classes', groupsLineBig: 'Groups of 21 or more, like whole classes: please book ahead', groupsLineBigBooked: 'Groups of 21 or more, like whole classes',
  menuType: 'Type them in myself', menuTypeSub: 'Each tour and its price, one line at a time',
  photosLeadCultural: 'Your guides, the places you share, a walk or a canoe on the water. Three photos is perfect.',
});
Object.assign(fr.tour, {
  groupsChipBig: '21+ ou classes entières', groupsLineBig: 'Groupes de 21 personnes ou plus, comme des classes entières : réservez à l’avance', groupsLineBigBooked: 'Groupes de 21 personnes ou plus, comme des classes entières',
  menuType: 'Je les tape moi-même', menuTypeSub: 'Chaque sortie et son prix, une ligne à la fois',
  photosLeadCultural: 'Vos guides, les lieux que vous faites découvrir, une marche ou un canot sur l’eau. Trois photos, c’est parfait.',
});
// Tour test 10 (Whistler fresh eyes, Gord, a horseback ranch in the Pemberton Meadows, 2026-11-18; Dayton approved): a third
// stretch of other hours (with the spring-and-fall tip), "Open on holidays" inside a stretch, and Good to know chips that
// end with ". " before the owner types.
Object.assign(en, {
  seasonEditQThird: 'Your third stretch of other hours',
  seaAdd3: '+ Add a third stretch with different hours', seaAdd3Sub: 'Like summer, winter, and your usual hours for spring and fall. You pick the dates next',
  seaAddLink3: 'A third stretch with different hours too? Save these and add it',
  seaSpringFallTip: 'Tip: your usual hours are the rest of the year. Closed some days in spring and fall too? Set your usual hours to your spring and fall hours.',
  seaWeather: 'Weather permitting (these dates)',
  seaHolidaysQ: 'Open on a holiday that falls on a closed day?', seaHolidays: 'Open on holidays (stat holidays and Christmas week)',
});
Object.assign(fr, {
  seasonEditQThird: 'Votre troisième période d’autres heures',
  seaAdd3: '+ Ajouter une troisième période aux heures différentes', seaAdd3Sub: 'Comme l’été, l’hiver, et vos heures habituelles pour le printemps et l’automne. Vous choisissez les dates ensuite',
  seaAddLink3: 'Une troisième période aux heures différentes aussi? Enregistrez celles-ci et ajoutez-la',
  seaSpringFallTip: 'Astuce : vos heures habituelles valent pour le reste de l’année. Fermé certains jours au printemps et à l’automne aussi? Réglez vos heures habituelles sur vos heures du printemps et de l’automne.',
  seaWeather: 'Selon la météo (ces dates)',
  seaHolidaysQ: 'Ouvert un jour férié qui tombe un jour de fermeture?', seaHolidays: 'Ouvert les jours fériés (et la semaine de Noël)',
});
// Tour test 11 (Whistler, 2026-11-18; Min-jun, sightseeing vans: hotel pickups, a private van per hour with a minimum,
// he dictates and typed his pickup into the Address box). The pickup option of the meeting-spot questions (Basics and
// "Where do people meet you?"), the hourly unit and minimum of the Private tours price, and the nudge on the Address box.
Object.assign(en.tour, {
  doorPick: 'Choose a photo I took there', doorPickSub: 'We read the spot from the photo’s location',
  doorPickNoGps: 'That photo has no location saved in it. Send it with your address and we’ll place the pin for you, or tap “Yes, I’m here” next time you’re there.',
  // Tour test 13: two ticks on the "by booking only" and "part of the year" screens.
  tWeatherAll: 'Every trip is weather permitting', tOffRequest: 'Off-season trips by request', tSnowOpen: 'Opening day depends on snow', tTicksLabel: 'Also true for your trips',
  // Tour test 13: the fallback for a photo with no location (as when the map won't load).
  doorPickAddr: 'Send it with my address and you place the pin', doorPickAddrSub: 'We look at your photo and put the pin on the spot, usually within a day',
  doorAddrQ: 'Send your meeting-spot photo', doorAddrLead: 'Your photo goes with your address. We place the pin on the spot from your photo, usually within a day.',
  pickupBtn: 'We pick you up (from hotels in the village)', pickupSub: 'Your page says “Pickup: hotels in the village”, with your office for directions',
  pickupOn: '✓ You pick people up from their hotels. Your address is your office.', pickupOff: 'We don’t pick people up',
  addrPickup: 'That reads like a pickup, not an address. Type your office’s street address here; then tap “We pick you up (from hotels in the village)”. Tap Save again to keep it as typed.',
  tprivPerQ: 'Is that price for the whole trip or per hour?', tprivPers: { trip: 'For the whole trip', hour: 'Per hour' },
  tprivMinQ: 'Minimum hours?', tprivMins: { 2: '2 hours', 3: '3 hours', 4: '4 hours', 5: '5 hours', 6: '6 hours', 8: '8 hours' },
});
Object.assign(fr.tour, {
  doorPick: 'Choisir une photo prise sur place', doorPickSub: 'Nous lisons l’endroit dans la position de la photo',
  doorPickNoGps: 'Cette photo ne contient pas de position. Envoyez-la avec votre adresse et nous placerons l’épingle pour vous, ou touchez « Oui, j’y suis » la prochaine fois que vous y êtes.',
  tWeatherAll: 'Chaque sortie dépend de la météo', tOffRequest: 'Hors saison, sorties sur demande', tSnowOpen: 'La date d’ouverture dépend de l’enneigement', tTicksLabel: 'Vrai aussi pour vos sorties',
  doorPickAddr: 'L’envoyer avec mon adresse, vous placez l’épingle', doorPickAddrSub: 'Nous regardons votre photo et plaçons l’épingle au bon endroit, habituellement en moins d’une journée',
  doorAddrQ: 'Envoyez la photo de votre point de rencontre', doorAddrLead: 'Votre photo part avec votre adresse. Nous plaçons l’épingle au bon endroit d’après votre photo, habituellement en moins d’une journée.',
  pickupBtn: 'Nous allons vous chercher (aux hôtels du village)', pickupSub: 'Votre page indique « Prise en charge : hôtels du village », avec votre bureau pour l’itinéraire',
  pickupOn: '✓ Vous allez chercher les gens à leur hôtel. Votre adresse est celle de votre bureau.', pickupOff: 'Nous n’allons pas chercher les gens',
  addrPickup: 'Cela ressemble à une prise en charge, pas à une adresse. Inscrivez ici l’adresse de votre bureau, puis touchez « Nous allons vous chercher (aux hôtels du village) ». Touchez Enregistrer de nouveau pour la garder telle quelle.',
  tprivPerQ: 'Ce prix est-il pour toute la sortie ou à l’heure?', tprivPers: { trip: 'Pour toute la sortie', hour: 'À l’heure' },
  tprivMinQ: 'Nombre d’heures minimum?', tprivMins: { 2: '2 heures', 3: '3 heures', 4: '4 heures', 5: '5 heures', 6: '6 heures', 8: '8 heures' },
});
// Tour test 15 (Whistler, 2026-11-18; Dave, summer canoe and kayak rentals, winter snowshoe tours; Dayton approved the season
// of each kind): the season question on the kinds screen (only with 2+ kinds and two seasons), the rentals hint on the
// price screen, and the Address box's two-spots nudge (tours have no meeting-spot step: Dayton, 2026-11-18).
Object.assign(en.tour, {
  ksQ: 'Which season does each run?', ksLead: 'We filled in the usual. Change any that’s wrong.', ksOpts: { summer: 'Summer', winter: 'Winter', both: 'Both' },
  tpriceMoreRentals: 'Several trips, or a winter and a summer price? Put your lowest price for one person here. Rentals priced per boat, board or hour go in “Your tours and prices”, the first of the extra details. A whole-boat charter or a trip just for one group goes in Private tours below.',
  addrTwoSpots: 'Put your main spot or office here. Guests get the exact meeting spot when they book.',
});
Object.assign(fr.tour, {
  ksQ: 'Quelle saison pour chacune?', ksLead: 'Nous avons rempli l’habituel. Changez ce qui ne va pas.', ksOpts: { summer: 'Été', winter: 'Hiver', both: 'Les deux' },
  tpriceMoreRentals: 'Plusieurs sorties, ou un prix d’hiver et un prix d’été? Inscrivez ici votre prix le plus bas pour une personne. Les locations à prix par bateau, par planche ou à l’heure vont dans « Vos sorties et tarifs », le premier des détails facultatifs. Un bateau nolisé au complet ou une sortie pour un seul groupe va dans Sorties privées, plus bas.',
  addrTwoSpots: 'Inscrivez ici votre point principal ou votre bureau. Les clients reçoivent le point de rencontre exact à la réservation.',
});
// Tour simplify (Dayton, 2026-11-18: "we want to keep this nice and easy for businesses to do and not overwhelming for
// them. if its overwhelming they will give up"): the three season ticks fold under one link, the third stretch sits behind
// "More options", and holidays and closures are an optional tile of their own (the last of the extra details).
Object.assign(en.tour.labels, { closures: 'Closures and holidays' });
Object.assign(fr.tour.labels, { closures: 'Fermetures et jours fériés' });
// Tour test 17 (Whistler, 2026-11-18; Sarah, closed Feb–Apr and Oct–Nov): two closed stretches on the months screen.
Object.assign(en.tour, { monthsSplitSaved: 'Saved: closed {a} to {b} every year, under Closures and holidays. Your season is below.', monthsClosedOneHere: 'Pick one stretch here, then add the other under Closures and holidays.' });
Object.assign(fr.tour, { monthsSplitSaved: 'Enregistré : fermé de {a} à {b} chaque année, sous Fermetures et jours fériés. Votre saison est ci-dessous.', monthsClosedOneHere: 'Choisissez une période ici, puis ajoutez l’autre sous Fermetures et jours fériés.' });
Object.assign(en.tour, {
  tFold: 'Anything else about your season?', seaMore: 'More options',
  openTwice: 'Closed twice a year, like a spring and a fall shoulder season? Add each one under “Closures and holidays” (in More about your tours) and tick “Every year”.',
});
Object.assign(fr.tour, {
  tFold: 'Autre chose sur votre saison?', seaMore: 'Plus d’options',
  openTwice: 'Fermé deux fois par année, comme au printemps et à l’automne? Ajoutez chaque période sous « Fermetures et jours fériés » (dans Plus de détails sur votre entreprise) et cochez « Chaque année ».',
});
// Tour test 16 (Whistler, 2026-11-18; Tom, bear viewing with a kids' price and a private vehicle): the price screen was a
// wall of small print, and "Put the lowest here" read as the kids' price while Help said the price for one adult. One short
// line under the box says the adult price; the rest (free tours, the checked-first limit, per-boat prices) is in Help. The
// per-boat and rental nudges after Save (tour test 15) are unchanged.
Object.assign(en.tour, {
  storyYearRound: 'You run part of the year, but this says year-round. Change or take out that sentence.',
  tpriceMore: 'The adult price. Kids’ prices and other trips go in “Your tours and prices”.',
  tpriceMoreRentals: 'The adult price. Kids’ prices, other trips and per-boat rentals go in “Your tours and prices”.',
  tprivLead: 'One price for the whole group, like a private vehicle or a day rate.',
});
Object.assign(fr.tour, {
  storyYearRound: 'Vous partez une partie de l’année, mais ce texte dit toute l’année. Changez ou retirez cette phrase.',
  tpriceMore: 'Le prix adulte. Les prix enfants et les autres sorties vont dans « Vos sorties et tarifs ».',
  tpriceMoreRentals: 'Le prix adulte. Les prix enfants, les autres sorties et les locations par bateau vont dans « Vos sorties et tarifs ».',
  tprivLead: 'Un seul prix pour tout le groupe, comme un véhicule privé ou un tarif à la journée.',
});
// Indoor places (2026-11-19, the indoor easy setup; Dayton: "keep this nice and easy for businesses to do and not
// overwhelming for them"): museums, galleries, theatres, cinemas, spas, pools, climbing gyms, arcades, escape rooms,
// bowling, play centres and classes. The tour's screens in indoor words: 7 essentials, 6 optional tiles. The kinds screen
// is 'indoor'; Price, Booking, Who can come, Good to know and Groups are the tour's screens with these words.
en.indoor = {
  hiLead: 'Let’s get your page ready, one question at a time. The 7 essentials take about 5 minutes. You can stop any time and carry on later.',
  timeLine: 'About 5 minutes for the essentials. You can stop any time and carry on later.',
  labels: { basics: 'Address, phone and website', hours: 'Your hours', indoor: 'What kind of place', price: 'Price', booking: 'Walk-ins or booking', offer: 'Who can come', photos: 'Photos',
    menu: 'Your prices', story: 'Your story and Known for', bring: 'Good to know', groups: 'Groups and parties', social: 'Instagram and Facebook', closures: 'Closures and holidays' },
  noLabels: { social: 'not on Instagram or Facebook', groups: 'no big groups', booking: 'no online bookings' },
  stStoryKnown: 'Known for on your page, story within a day', stGroupsLink: 'on your page, new booking link within a day',
  basicsQ: 'Is this your address, phone and website?',
  photosQ: 'Add photos of your place', photosLead: 'Your space, what people do here, your guests having fun. Three photos is perfect.', photosNoMore: 'No, I’m done with photos',
  // Your hours
  allYearClosed: 'We’re closed part of the year', allYearClosedSub: 'Like open May to September only. You pick the dates.',
  seaMore: 'Different hours in summer or winter?', allYearLead: 'Closed, or on different hours, for part of the year? Say so here.',
  // Indoor test 10 (2026-11-19): a maintenance shutdown is a closure.
  allYearShutHint: 'Closed a week or two each year, like a maintenance shutdown? Add it under Closures and holidays.',
  noDogsSub: 'Not inside', noDogsSubInside: 'Not inside',
  hoursQ: 'Are these still your hours?', needOpenDayAppt: 'Please set at least one open day. No set hours? Tap “We don’t have set hours” below.',
  noSetHours: 'We don’t have set hours (shows or classes only)', noSetHoursNow: 'No set hours: shows or classes only ✓',
  noSetHoursSaved: 'Your old weekly hours are off your page. It says “Times vary · check before you go”.',
  yearNoSetQ: 'Are you open all year?', yearNoSetLead: 'If you’re only open for a season, like May to September, tap it and pick your dates.',
  yearNoSetYes: 'Yes, all year', yearNoSetKeep: 'Yes, those are my dates', yearNoSetChange: 'Change my dates',
  // What kind of place
  tkindQ: 'What kind of place are you?', tkindLead: 'Pick up to 3, the main one first. They show on your card and help search and Build My Trip find you.',
  tkindNeed: 'Please tap what kind of place you are (up to 3).', tkindMax: 'Up to 3. Tap one you picked to take it off first.',
  tlengthQ: 'How long do people usually stay?', tlengths: { '1h': 'Up to 1 hour', '1-2h': '1 to 2 hours', '2-3h': '2 to 3 hours', half: 'Half a day or more' },
  tlengthNeed: 'Please tap how long most people stay.',
  kindsGuess: 'We picked these from your page. Check them: tap to change.', kindsGuessFold: 'We picked this from your page. Not right? Tap Change.', kindsChange: 'Change',
  guessCheck: 'We picked the usual for your kind of place. Tap another if it’s different.',
  guessKind: 'We picked the usual for your kind of place. Tap another if it’s different.',
  ageSuggest: 'Suggested: {age}. Tap it to confirm, or tap another age.',
  stAgeTap: 'tap an age to confirm',
  // Price
  tpriceQ: 'What does it cost?', tpriceLead: 'The price for one adult. It shows on your card.', tpriceLeadPick: 'Your card will say “Adults {x}”.', tpriceLeadFree: 'Your card will say “Free”.',
  tpriceLabel: 'Adult price, in dollars', tpriceMore: 'Your other prices (kids, seniors, passes, packages) go in “Your prices”, the first of the extra details.',
  tpriceGuess: 'We picked this from your page. Check it, and change it if it’s not right.',
  tpriceWaiting: 'You sent {x}. We’re checking it; it will show within a day.', tpriceNeed: 'We couldn’t find a price in that. Type your main price with its number, like 25. Some people get in free (like adults)? Add that line in Your prices. Nobody pays? Tap Free entry.',
  tpriceSavedLive: 'Your price is on your page and your card now.', tpriceSavedDay: 'We’re checking {x}. A price over {n} is checked first; it shows within a day.',
  tpriceSavedFree: 'Your page and your card say “Free” now.', tpriceCard: 'Adults {x}', tfreeCard: 'Free', tfreeWords: { free: 'Free entry', donation: 'By donation' },
  // Walk-ins or booking
  bookShows: 'Your page’s button: {x}', ibookQ: 'Can people just walk in?', ibooks: { no: 'Yes, walk-ins welcome', busy: 'Yes, but book ahead for weekends and busy times', ahead: 'No, please book ahead' },
  ibookNeed: 'Please tap one: walk-ins welcome, or book ahead.',
  tbookQ: 'Your booking or tickets link (optional)', tbookLead: 'It puts a Book button on your page.',
  bookLinkLabel: 'Booking or tickets link', bookLinkEx: 'your website’s booking or tickets page, or the booking app you use', noBookLink: 'We don’t take bookings online',
  bookLinkBad: 'Please check the link, for example yourplace.com/book.',
  tbookSavedLink: 'Your answer is on your page now. We check a new booking link first, usually within a day.',
  // Who can come
  offerQ: 'Who can come?', offerLead: 'Families check this before they visit.',
  tageQ: 'From what age?', tages: { all: 'All ages', 3: '3+', 4: '4+', 5: '5+', 6: '6+', 7: '7+', 8: '8+', 10: '10+', 12: '12+', 16: '16+', 19: '19+' }, tadult: 'Under 18s come with an adult',
  tageNeed: 'Please tap the youngest age you take (or All ages).',
  // Good to know
  bringQ: 'Good to know', bringLead: 'Anything people should know before they come? Two or three short lines.',
  bringEx: 'Grip socks required (we sell them for $3). Lockers available.',
  bringNeed: 'Please type a line, or tap one of the answers below.', bringNoLink: 'Please leave links out of this line. Your website goes in Address, phone and website, and your Website button links to it. Write “see our website” instead.',
  bringGuess: 'We found this online. Check it. Answers you tap below are added after it.',
  bringClash: 'Found online, may not match your answers: check it. Type your own line below, or skip to leave it as it is.',
  // Your story and Known for
  storyQ: 'Tell visitors about your place', storyLabel: 'About your place', storyEx: 'A family-run escape room since 2016, with six themed rooms for 2 to 8 players.',
  knownQ: 'What are you known for?', knownLead: 'One line is perfect. It shows under “Your visit” on your page.', knownEx: 'Six themed rooms, great for birthdays',
  knownGuess: 'We found this online. Check it, and change any words that aren’t right.',
  storyKnownSaved: 'Your Known for line is on your page now. Your story will show within a day.',
  // Groups and parties
  groupsQ: 'Groups and parties: from what size should they book ahead?', groupsLead: 'Tap a size, then add birthday parties, school groups or private bookings in your own words.',
  groupsEx: 'Birthday parties with a private room for up to 20. School groups welcome', groupsLine: 'Groups of {n} or more: please book ahead',
  quickGroups: ['Groups of 8 or more: please book ahead', 'Groups of 10 or more: please book ahead', 'Groups of 12 or more: please book ahead', 'Groups of 15 or more: please book ahead', 'Groups of 20 or more: please book ahead'],
  groupsLineLabel: 'Your Groups line', groupsNone: 'We can’t take big groups', groupsNeed: 'Please tap a size or type a line, or tap “We can’t take big groups”.',
  groupsNoLink: 'Please leave links out of the Groups line.', groupsSavedLink: 'Your Groups line is on your page now. We check a new booking link first, usually within a day.',
  // Instagram and Facebook on one screen
  socialQ: 'Instagram and Facebook', socialLead: 'Fill in the ones you have. Your page links to them.', socialNeed: 'Please type your Instagram or Facebook, or tap an answer under each one.',
  hoursSavedNow: '✓ Your hours are saved.', hoursSentNow: '✓ Your hours are sent.', igLead: 'Type your Instagram name, like @yourplace.',
  // Your prices (the menu feature in price words)
  menuQ: 'How should we add your prices?', menuLead: 'Every ticket, pass, class or party package and what it costs. A photo of your price sheet or a link to your prices page is perfect. It’s optional.',
  // Indoor test 7 (2026-11-19): a free or by-donation place has nothing it must list here.
  menuFreeSub: 'Anything that costs extra, like classes or tours? Optional',
  stMenuFree: 'optional: free entry already counts',
  menuLeadFree: 'Entry is free, so you can skip this. Anything that costs extra, like classes or tours? A photo of the price list or a link is perfect.',
  menuLeadDonation: 'Entry is by donation, so you can skip this. Anything that costs extra, like classes or tours? A photo of the price list or a link is perfect.',
  snap: 'Take a photo of your price sheet', snapSub: 'Or your brochure, one page at a time', upload: 'Upload your price list', uploadSub: 'A file or photos from your phone or computer',
  web: 'My prices are on my website', menuSocial: 'My prices are on Facebook or Instagram',
  emailQ: 'Email your prices to us', emailLead: 'Send a photo or a file of your price list. Put “{name}” in the subject.', mailSubject: 'Prices for {name}',
  menuSentEmail: '✓ You said you’ll email your prices.', menuNote: 'Sent from the easy setup. Please add our prices to our page.',
  menuSentQ: 'Your prices are sent ✓', menuNewer: 'Want to send a newer list?', menuSent: '✓ Your prices are sent.', menuLiveQ: 'Your prices are live ✓',
  webQ: 'Is this where your prices are?', webLead: 'We filled in your website’s address. If your prices have their own page, type its name after the last /, like /prices.',
  webQEmpty: 'Where are your prices online?', webLeadEmpty: 'Type the address of the page your prices are on.', webLabel: 'Prices page web address',
  webEmpty: 'Please type the address of your prices page, like www.yourplace.com/prices.',
  upQ: 'Upload your price list', upQSome: 'Your price list', upLead: 'Pick the file your prices are in. A file or photos both work.', upPick: 'Choose my price list file', sendMenu: 'Send my prices',
  camQ: 'Snap your price sheet', camLead: 'Hold your phone over the price sheet so the whole page fits.', page: 'Price list page {n}',
  menuSocialQ: 'Where are your prices?', menuSocialLead: 'Paste the link to your Facebook or Instagram page or post with your prices. Or type the page name and we’ll find it.',
  menuSocialNote: 'Our prices are on our Facebook or Instagram page: “{name}”. Please find them and add them as our prices link.',
  savedMenuSocialName: 'We’ll find your prices on that page and add them within a day.',
  menuType: 'Type them in myself', menuTypeSub: 'Each ticket or pass and its price, one line at a time',
  menuSentToast: '✓ Your prices are sent. We check them first, then add them to your page within a day.',
  helpTail: 'Photos, your prices and your description show on your page within a day. So does a new address or website, if you changed it. A new phone number and everything else is on your page right away.',
  countOf: '{n} / {max}', countFull: 'That’s the limit ({max} characters). Shorten a line to add more.',
  countOver: '{n} / {max}: {d} over. When you save, we keep it to the last full sentence.',
  fitRest: 'That was over {max} characters, so we kept it to the last full sentence. Left out: “{rest}”. Tap Save again to keep it as it is now.',
  trimResearch: 'To fit your answers in, we took out part of the line we found online: “{rest}”. Your own taps and words stay.',
};
fr.indoor = {
  hiLead: 'Préparons votre page, une question à la fois. Les 7 essentiels prennent environ 5 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  timeLine: 'Environ 5 minutes pour l’essentiel. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { basics: 'Adresse, téléphone et site Web', hours: 'Vos heures', indoor: 'Quel genre d’endroit', price: 'Prix', booking: 'Sans réservation ou réserver', offer: 'Qui peut venir', photos: 'Photos',
    menu: 'Vos tarifs', story: 'Votre histoire et ce pour quoi vous êtes connus', bring: 'Bon à savoir', groups: 'Groupes et fêtes', social: 'Instagram et Facebook', closures: 'Fermetures et jours fériés' },
  noLabels: { social: 'pas sur Instagram ni Facebook', groups: 'pas de grands groupes', booking: 'pas de réservations en ligne' },
  stStoryKnown: 'Votre spécialité est en ligne; votre histoire le sera d’ici un jour', stGroupsLink: 'sur votre page, nouveau lien de réservation d’ici un jour',
  basicsQ: 'Est-ce bien votre adresse, votre téléphone et votre site Web?',
  photosQ: 'Ajoutez des photos de votre endroit', photosLead: 'Votre espace, ce qu’on y fait, vos clients qui s’amusent. Trois photos, c’est parfait.', photosNoMore: 'Non, j’ai fini les photos',
  allYearClosed: 'Nous fermons une partie de l’année', allYearClosedSub: 'Par exemple ouvert de mai à septembre seulement. Vous choisissez les dates.',
  seaMore: 'Des heures différentes l’été ou l’hiver?', allYearLead: 'Fermé, ou des heures différentes, une partie de l’année? Dites-le ici.',
  allYearShutHint: 'Fermé une semaine ou deux chaque année, comme pour un arrêt d’entretien? Ajoutez-le dans Fermetures et jours fériés.',
  noDogsSub: 'Pas à l’intérieur', noDogsSubInside: 'Pas à l’intérieur',
  hoursQ: 'Est-ce que ce sont toujours vos heures?', needOpenDayAppt: 'Indiquez au moins un jour d’ouverture. Pas d’heures fixes? Touchez « Nous n’avons pas d’heures fixes » plus bas.',
  noSetHours: 'Nous n’avons pas d’heures fixes (spectacles ou cours seulement)', noSetHoursNow: 'Pas d’heures fixes : spectacles ou cours seulement ✓',
  noSetHoursSaved: 'Vos anciennes heures de la semaine sont retirées de votre page. Elle indique « Horaires variables · vérifiez avant d’y aller ».',
  yearNoSetQ: 'Êtes-vous ouvert toute l’année?', yearNoSetLead: 'Si vous êtes ouvert seulement une saison, par exemple de mai à septembre, touchez ce choix et indiquez vos dates.',
  yearNoSetYes: 'Oui, toute l’année', yearNoSetKeep: 'Oui, ce sont mes dates', yearNoSetChange: 'Modifier mes dates',
  tkindQ: 'Quel genre d’endroit êtes-vous?', tkindLead: 'Choisissez-en jusqu’à 3, le principal d’abord. Ils paraissent sur votre fiche et aident la recherche et Planifier mon voyage à vous trouver.',
  tkindNeed: 'Touchez le genre d’endroit que vous êtes (jusqu’à 3).', tkindMax: 'Jusqu’à 3. Touchez d’abord un choix pour le retirer.',
  tlengthQ: 'Combien de temps les gens restent-ils d’habitude?', tlengths: { '1h': 'Jusqu’à 1 heure', '1-2h': '1 à 2 heures', '2-3h': '2 à 3 heures', half: 'Une demi-journée ou plus' },
  tlengthNeed: 'Touchez combien de temps la plupart des gens restent.',
  kindsGuess: 'Nous les avons choisis d’après votre page. Vérifiez-les : touchez pour changer.', kindsGuessFold: 'Nous l’avons choisi d’après votre page. Ce n’est pas ça? Touchez Modifier.', kindsChange: 'Modifier',
  guessCheck: 'Nous avons choisi l’habituel pour votre genre d’endroit. Touchez-en un autre si c’est différent.',
  guessKind: 'Nous avons choisi l’habituel pour votre genre d’endroit. Touchez-en un autre si c’est différent.',
  ageSuggest: 'Suggéré : {age}. Touchez-le pour confirmer, ou touchez un autre âge.',
  stAgeTap: 'touchez un âge pour confirmer',
  tpriceQ: 'Combien ça coûte?', tpriceLead: 'Le prix pour un adulte. Il paraît sur votre fiche.', tpriceLeadPick: 'Votre fiche indiquera « Adultes : {x} ».', tpriceLeadFree: 'Votre fiche indiquera « Gratuit ».',
  tpriceLabel: 'Prix adulte, en dollars', tpriceMore: 'Vos autres prix (enfants, aînés, laissez-passer, forfaits) vont dans « Vos tarifs », le premier des détails facultatifs.',
  tpriceGuess: 'Nous l’avons choisi d’après votre page. Vérifiez-le, et changez-le s’il n’est pas exact.',
  tpriceWaiting: 'Vous avez envoyé {x}. Nous le vérifions; il s’affichera d’ici un jour.', tpriceNeed: 'Nous n’avons pas trouvé de prix. Écrivez votre prix principal avec son chiffre, par exemple 25. Certains entrent gratuitement (comme les adultes)? Ajoutez cette ligne dans Vos tarifs. Personne ne paie? Touchez Entrée gratuite.',
  tpriceSavedLive: 'Votre prix est sur votre page et votre fiche maintenant.', tpriceSavedDay: 'Nous vérifions {x}. Un prix de plus de {n} est vérifié d’abord; il s’affiche d’ici un jour.',
  tpriceSavedFree: 'Votre page et votre fiche indiquent « Gratuit » maintenant.', tpriceCard: 'Adultes : {x}', tfreeCard: 'Gratuit', tfreeWords: { free: 'Entrée gratuite', donation: 'Contribution volontaire' },
  bookShows: 'Le bouton de votre page : {x}', ibookQ: 'Peut-on venir sans réservation?', ibooks: { no: 'Oui, sans réservation', busy: 'Oui, mais réservez pour les fins de semaine et les périodes achalandées', ahead: 'Non, réservez à l’avance' },
  ibookNeed: 'Touchez une réponse : sans réservation, ou réserver à l’avance.',
  tbookQ: 'Votre lien de réservation ou de billets (facultatif)', tbookLead: 'Il ajoute un bouton Réserver à votre page.',
  bookLinkLabel: 'Lien de réservation ou de billets', bookLinkEx: 'la page de réservation ou de billets de votre site, ou l’application de réservation que vous utilisez', noBookLink: 'Nous ne prenons pas de réservations en ligne',
  bookLinkBad: 'Vérifiez le lien, par exemple votreendroit.com/reserver.',
  tbookSavedLink: 'Votre réponse est sur votre page maintenant. Nous vérifions d’abord un nouveau lien de réservation, en général d’ici un jour.',
  offerQ: 'Qui peut venir?', offerLead: 'Les familles le vérifient avant de venir.',
  tageQ: 'À partir de quel âge?', tages: { all: 'Tous les âges', 3: '3+', 4: '4+', 5: '5+', 6: '6+', 7: '7+', 8: '8+', 10: '10+', 12: '12+', 16: '16+', 19: '19+' }, tadult: 'Les moins de 18 ans viennent avec un adulte',
  tageNeed: 'Touchez l’âge minimum que vous acceptez (ou Tous les âges).',
  bringQ: 'Bon à savoir', bringLead: 'Quelque chose à savoir avant de venir? Deux ou trois courtes lignes.',
  bringEx: 'Chaussettes antidérapantes obligatoires (en vente à 3 $). Casiers offerts.',
  bringNeed: 'Écrivez une ligne, ou touchez une des réponses ci-dessous.', bringNoLink: 'Gardez les liens hors de cette ligne. Votre site Web va dans Adresse, téléphone et site Web, et votre bouton Site Web y mène. Écrivez plutôt « voyez notre site Web ».',
  bringGuess: 'Nous avons trouvé ceci en ligne. Vérifiez-le. Les réponses touchées ci-dessous s’ajoutent après.',
  bringClash: 'Trouvé en ligne, peut ne pas correspondre à vos réponses : vérifiez-le. Tapez votre propre ligne ci-dessous, ou passez pour le laisser tel quel.',
  storyQ: 'Parlez de votre endroit aux visiteurs', storyLabel: 'À propos de votre endroit', storyEx: 'Un jeu d’évasion familial depuis 2016, avec six salles thématiques pour 2 à 8 joueurs.',
  knownQ: 'Pour quoi êtes-vous connus?', knownLead: 'Une ligne, c’est parfait. Elle paraît en haut de « Planifiez votre visite » sur votre page en français.', knownEx: 'Six salles thématiques, idéal pour les anniversaires',
  knownGuess: 'Nous avons trouvé ceci en ligne. Vérifiez-le et changez les mots qui ne conviennent pas.',
  storyKnownSaved: 'Votre spécialité est sur votre page maintenant. Votre histoire s’affichera d’ici un jour.',
  groupsQ: 'Groupes et fêtes : à partir de combien de personnes doivent-ils réserver?', groupsLead: 'Touchez une taille, puis ajoutez les fêtes d’anniversaire, les groupes scolaires ou les réservations privées dans vos mots.',
  groupsEx: 'Fêtes d’anniversaire avec salle privée jusqu’à 20 personnes. Groupes scolaires bienvenus', groupsLine: 'Groupes de {n} personnes ou plus : réservez à l’avance',
  quickGroups: ['Groupes de 8 personnes ou plus : réservez à l’avance', 'Groupes de 10 personnes ou plus : réservez à l’avance', 'Groupes de 12 personnes ou plus : réservez à l’avance', 'Groupes de 15 personnes ou plus : réservez à l’avance', 'Groupes de 20 personnes ou plus : réservez à l’avance'],
  groupsLineLabel: 'Votre ligne Groupes', groupsNone: 'Nous ne pouvons pas accueillir de grands groupes', groupsNeed: 'Touchez une taille ou écrivez une ligne, ou touchez « Nous ne pouvons pas accueillir de grands groupes ».',
  groupsNoLink: 'Gardez les liens hors de la ligne Groupes.', groupsSavedLink: 'Votre ligne Groupes est sur votre page maintenant. Nous vérifions d’abord un nouveau lien de réservation, en général d’ici un jour.',
  socialQ: 'Instagram et Facebook', socialLead: 'Remplissez ceux que vous avez. Votre page y mène.', socialNeed: 'Écrivez votre Instagram ou votre Facebook, ou touchez une réponse sous chacun.',
  hoursSavedNow: '✓ Vos heures sont enregistrées.', hoursSentNow: '✓ Vos heures sont envoyées.', igLead: 'Écrivez votre nom Instagram, comme @votreendroit.',
  menuQ: 'Comment ajouter vos tarifs?', menuLead: 'Chaque billet, laissez-passer, cours ou forfait de fête et son prix. Une photo de votre grille tarifaire ou un lien vers votre page de prix, c’est parfait. C’est facultatif.',
  menuFreeSub: 'Quelque chose de payant, comme des cours ou des visites? Facultatif',
  stMenuFree: 'facultatif : l’entrée gratuite compte déjà',
  menuLeadFree: 'L’entrée est gratuite, vous pouvez donc passer cette étape. Quelque chose de payant, comme des cours ou des visites? Une photo de la liste de prix ou un lien, c’est parfait.',
  menuLeadDonation: 'L’entrée est à contribution volontaire, vous pouvez donc passer cette étape. Quelque chose de payant, comme des cours ou des visites? Une photo de la liste de prix ou un lien, c’est parfait.',
  snap: 'Photographier votre grille tarifaire', snapSub: 'Ou votre brochure, une page à la fois', upload: 'Téléverser votre liste de prix', uploadSub: 'Un fichier ou des photos de votre téléphone ou ordinateur',
  web: 'Mes tarifs sont sur mon site Web', menuSocial: 'Mes tarifs sont sur Facebook ou Instagram',
  emailQ: 'Envoyez-nous vos tarifs par courriel', emailLead: 'Envoyez une photo ou un fichier de votre liste de prix. Indiquez « {name} » dans l’objet.', mailSubject: 'Tarifs de {name}',
  menuSentEmail: '✓ Vous avez dit que vous enverrez vos tarifs par courriel.', menuNote: 'Envoyé depuis la configuration simple. Merci d’ajouter nos tarifs à notre page.',
  menuSentQ: 'Vos tarifs sont envoyés ✓', menuNewer: 'Voulez-vous envoyer une liste plus récente?', menuSent: '✓ Vos tarifs sont envoyés.', menuLiveQ: 'Vos tarifs sont en ligne ✓',
  webQ: 'Vos tarifs sont-ils à cette adresse?', webLead: 'Nous avons inscrit l’adresse de votre site Web. Si vos prix ont leur propre page, tapez son nom après le dernier /, comme /tarifs.',
  webQEmpty: 'Où sont vos tarifs en ligne?', webLeadEmpty: 'Tapez l’adresse de la page où se trouvent vos prix.', webLabel: 'Adresse Web de la page des prix',
  webEmpty: 'Écrivez l’adresse de votre page de prix, comme www.votreendroit.com/tarifs.',
  upQ: 'Téléversez votre liste de prix', upQSome: 'Votre liste de prix', upLead: 'Choisissez le fichier de vos tarifs. Un fichier ou des photos, les deux fonctionnent.', upPick: 'Choisir le fichier de ma liste de prix', sendMenu: 'Envoyer mes tarifs',
  camQ: 'Photographiez votre grille tarifaire', camLead: 'Tenez votre téléphone au-dessus de la grille tarifaire pour que toute la page soit visible.', page: 'Page {n} de la liste de prix',
  menuSocialQ: 'Où sont vos tarifs?', menuSocialLead: 'Collez le lien de votre page ou publication Facebook ou Instagram avec vos prix. Ou tapez le nom de la page et nous la trouverons.',
  menuSocialNote: 'Nos tarifs sont sur notre page Facebook ou Instagram : « {name} ». Merci de les trouver et de les ajouter comme lien de nos prix.',
  savedMenuSocialName: 'Nous trouverons vos tarifs sur cette page et les ajouterons d’ici un jour.',
  menuType: 'Je les tape moi-même', menuTypeSub: 'Chaque billet ou laissez-passer et son prix, une ligne à la fois',
  menuSentToast: '✓ Vos tarifs sont envoyés. Nous les vérifions d’abord, puis les ajoutons à votre page d’ici un jour.',
  helpTail: 'Les photos, vos tarifs et votre description s’affichent d’ici un jour, tout comme une nouvelle adresse ou un nouveau site Web si vous les avez modifiés. Un nouveau numéro de téléphone et tout le reste sont en ligne tout de suite.',
  countOf: '{n} / {max}', countFull: 'C’est la limite ({max} caractères). Raccourcissez une ligne pour en ajouter.',
  countOver: '{n} / {max} : {d} de trop. À l’enregistrement, nous gardons jusqu’à la dernière phrase complète.',
  fitRest: 'Ça dépassait {max} caractères, alors nous avons gardé jusqu’à la dernière phrase complète. Laissé de côté : « {rest} ». Touchez Enregistrer de nouveau pour le garder ainsi.',
  trimResearch: 'Pour faire place à vos réponses, nous avons retiré une partie de la ligne trouvée en ligne : « {rest} ». Vos réponses et vos mots restent.',
  moreQ: 'Plus sur votre endroit',
};
// Indoor test 1 (2026-11-19; Margaret, a by-donation museum): By donation keeps the adult price box, as the suggested amount.
// Indoor test 1: no "lunch & dinner" on an indoor place's day card (a pool or a theatre that closes in between).
Object.assign(en.indoor, { addSecond: '+ Add a second time (if you close in between)', twoTimesMax: 'Up to two times a day.' });
// Indoor test 11 (2026-11-19; Kim: a closed day said "Open this day" on one row and "Reopen" on another): one wording.
Object.assign(en.indoor, { reopenDay: 'Open this day' }); Object.assign(fr.indoor, { reopenDay: 'Ouvrir ce jour' });
Object.assign(fr.indoor, { addSecond: '+ Ajouter une deuxième plage (si vous fermez entre les deux)', twoTimesMax: 'Jusqu’à deux plages par jour.' });
Object.assign(en.indoor, { tsuggLabel: 'Suggested amount (optional)', tdonationCard: 'By donation', tsuggNeed: 'Just the number, like 5. No suggested amount? Leave the box empty.',
  seaClosuresHint: 'Closed over Christmas or for a winter break? Add it under Closures in More about your place.',
  tpriceLeadDonation: 'Your card will say “By donation”.', tpriceLeadDonationSugg: 'Your page will say “By donation (suggested {x})”.', tpriceSavedDonation: 'Your page and your card say “By donation” now.' });
Object.assign(fr.indoor, { tsuggLabel: 'Montant suggéré (facultatif)', tdonationCard: 'Contribution volontaire', tsuggNeed: 'Seulement le chiffre, par exemple 5. Pas de montant suggéré? Laissez la case vide.',
  seaClosuresHint: 'Fermé pendant les Fêtes ou pour une pause d’hiver? Ajoutez-le sous Fermetures dans Plus sur votre endroit.',
  tpriceLeadDonation: 'Votre fiche indiquera « Contribution volontaire ».', tpriceLeadDonationSugg: 'Votre page indiquera « Contribution volontaire (suggérée : {x}) ».', tpriceSavedDonation: 'Votre page et votre fiche indiquent « Contribution volontaire » maintenant.' });
// Indoor test 2 (2026-11-19; Jordan, escape rooms: "120 per room" was saved as $120 a person): a price for a whole room, lane,
// game or group. One small choice under the price box (Per person, the default / Per room or group); "per room", "per lane",
// "per game", "per group" or "per party" in the box picks it for her, and "2-6 players" or "up to 8" says who it's for.
Object.assign(en.indoor, { iperChips: { person: 'Per person', group: 'Per room or group' }, iperWords: { room: 'room', lane: 'lane', game: 'game', group: 'group' },
  iperOne: { room: 'Price for one room, in dollars', lane: 'Price for one lane, in dollars', game: 'Price for one game, in dollars', group: 'Price for one group, in dollars' },
  tpriceLeadPer: 'Your page will say “{page}”. Your card: “From {x} / {u}”.', ipageLine: 'From {x} per {u}{size}', isizeRange: ' ({a}–{b} {who})', isizeUpTo: ' (up to {b} {who})', iwho: { players: 'players', people: 'people' },
  iperRead: 'You typed a price per {u}, so we picked Per room or group. Tap Per person if it’s for one person.',
  iperNeed: 'Is that price for a whole {u}? Tap Per room or group. Or type the price for one person, like 25.', tpriceCardPer: 'From {x} / {u}',
  // Indoor test 16: a minimum typed after a price per person ("35 per person, min 2 players").
  iminSize: ' ({n}-{one} minimum)', iwhoOne: { players: 'player', people: 'person' } });
Object.assign(fr.indoor, { iperChips: { person: 'Par personne', group: 'Par salle ou groupe' }, iperWords: { room: 'salle', lane: 'allée', game: 'partie', group: 'groupe' },
  iperOne: { room: 'Prix pour une salle, en dollars', lane: 'Prix pour une allée, en dollars', game: 'Prix pour une partie, en dollars', group: 'Prix pour un groupe, en dollars' },
  tpriceLeadPer: 'Votre page indiquera « {page} ». Votre fiche : « À partir de {x} / {u} ».', ipageLine: 'À partir de {x} par {u}{size}', isizeRange: ' ({a} à {b} {who})', isizeUpTo: ' (jusqu’à {b} {who})', iwho: { players: 'joueurs', people: 'personnes' },
  iperRead: 'Vous avez écrit un prix par {u}, alors nous avons choisi Par salle ou groupe. Touchez Par personne si c’est pour une personne.',
  iperNeed: 'Ce prix est-il pour {one}? Touchez Par salle ou groupe. Ou écrivez le prix pour une personne, par exemple 25.', iperOneFr: { room: 'toute une salle', lane: 'toute une allée', game: 'toute une partie', group: 'tout un groupe' }, tpriceCardPer: 'À partir de {x} / {u}',
  iminSize: ' (minimum {n} {who})', iwhoOne: { players: 'joueur', people: 'personne' } });
// Indoor test 2 (2026-11-19): the Good to know example by the main kind (like its chips): no grip socks for an escape room.
Object.assign(en.indoor, { bringExKinds: { gallery: 'Most art is for sale, and we can ship it. Free parking behind the gallery.', arts: 'Gift shop by the entrance. No flash photography.', active: 'Grip socks required (we sell them for $3). Lockers available.',
  spa: 'Bring a swimsuit. Robes and towels provided.', general: 'Arrive 15 minutes early. Free parking behind the building.',
  shows: 'Doors open 30 minutes before the show. Free parking behind the building.', cinema: 'Doors open 30 minutes before the first show. Concession stand with popcorn.', pool: 'Bring a swimsuit and a towel. Lockers by the change rooms.',
  classes: 'Wear clothes that can get messy. Painted pieces are fired and ready in about a week.',
  bowling: 'Leagues use most lanes on weeknights: call ahead. Licensed lounge. Bumpers for kids.',
  kids: 'Grip socks required (we sell them for $3). An adult stays with their kids. Coffee for parents.',
  // Indoor test 12 (2026-11-19): a yoga studio's own example.
  yoga: 'Hot room classes: bring water and a towel. Mats to rent for $3. Arrive 15 minutes early.' } });
Object.assign(fr.indoor, { bringExKinds: { gallery: 'La plupart des œuvres sont à vendre, et nous pouvons les expédier. Stationnement gratuit derrière la galerie.', arts: 'Boutique à l’entrée. Photos sans flash.', active: 'Chaussettes antidérapantes obligatoires (en vente à 3 $). Casiers offerts.',
  spa: 'Apportez votre maillot. Peignoirs et serviettes fournis.', general: 'Arrivez 15 minutes d’avance. Stationnement gratuit derrière le bâtiment.',
  shows: 'Portes ouvertes 30 minutes avant le spectacle. Stationnement gratuit derrière le bâtiment.', cinema: 'Portes ouvertes 30 minutes avant la première séance. Comptoir de friandises avec maïs soufflé.', pool: 'Apportez votre maillot et une serviette. Casiers près des vestiaires.',
  classes: 'Portez des vêtements qui peuvent se salir. Les pièces peintes sont cuites et prêtes en une semaine environ.',
  bowling: 'Les ligues occupent la plupart des allées en semaine : appelez avant. Salon avec permis d’alcool. Bandes pour les enfants.',
  kids: 'Chaussettes antidérapantes obligatoires (en vente à 3 $). Un adulte reste avec ses enfants. Café pour les parents.',
  yoga: 'Cours en salle chaude : apportez de l’eau et une serviette. Tapis à louer pour 3 $. Arrivez 15 minutes d’avance.' } });
// Indoor test 3 (2026-11-19; Diane, a community theatre in Penticton, shows only). Wording only: no new fields or chips.
// - The hint under "We don't have set hours": box office hours go in Good to know, never as the hours (they turned into
//   "Closed Saturdays" for a Saturday-night theatre).
// - A theatre (its main kind) is asked about tickets, and its price is its lowest regular ticket ("Tickets from $25").
// - A range ("$25 - $55", "25 to 55") is read as its low number.
// - The story and Known for examples follow the main kind (like the Good to know example).
// Sport test 9 (2026-11-21; Gord's "My prices are on my website" was filled with his Chronogolf tee-time link): a rates
// page only, never a booking link; with none found, the box starts empty with a hint.
Object.assign(en.indoor, { partTimesQ: 'Part of the place with its own times? (optional)', partTimesOpen: 'Part of the place has its own times? Add it', partTimesPh: 'e.g. Range: April–October\nFitting bay: open all winter by appointment', partTimesHint: 'One line each, up to 3. Your season and hours stay as they are: this shows beside them as that part’s times. Then tap your answer above.', partTimesKeep: 'Add: “{line}”' });
Object.assign(en.indoor, { webWhatShows: 'Your page will link to your rates page (your prices aren’t copied).', webSavedLink: 'Your page will link to your rates page, usually within a day (we check the link first).', webLeadRates: 'We filled in the rates page we found on your website. Check it’s the right one.', webLeadRatesEmpty: 'Type your rates page’s address, like yoursite.com/rates (not your booking page). Or use your website’s home page.' });
Object.assign(fr.indoor, { partTimesQ: 'Une partie de l’endroit a ses propres heures? (facultatif)', partTimesOpen: 'Une partie de l’endroit a ses propres heures? Ajoutez-la', partTimesPh: 'p. ex. Champ de pratique : d’avril à octobre\nBaie d’ajustement : ouverte tout l’hiver sur rendez-vous', partTimesHint: 'Une ligne chacune, jusqu’à 3. Votre saison et vos heures restent les mêmes : ceci paraît à côté, comme les heures de cette partie. Puis touchez votre réponse plus haut.', partTimesKeep: 'Ajouter : « {line} »' });
Object.assign(fr.indoor, { webWhatShows: 'Votre page renverra à votre page des tarifs (vos prix ne sont pas copiés).', webSavedLink: 'Votre page renverra à votre page des tarifs, en général d’ici un jour (nous vérifions le lien d’abord).', webLeadRates: 'Nous avons inscrit la page des tarifs trouvée sur votre site. Vérifiez que c’est la bonne.', webLeadRatesEmpty: 'Inscrivez l’adresse de votre page des tarifs, comme votresite.com/tarifs (pas votre page de réservation). Ou prenez la page d’accueil de votre site.' });
// Sport test 8 (2026-11-21; Dayton approved): a walk-on or 9-hole course's Good to know chips. The big-course chips that
// don't fit it ("Pro shop", "Dress code: collared shirts", "Driving range on site") make room, so the count stays the same.
// Sport test 8 (2026-11-21; Marg's golf course was asked "Patio only / Inside and patio / Water bowls at the door"): the
// dog follow-up in each sport kind's own words (the same three-chip screen, reworded). [chips, example] by kind.
Object.assign(en.indoor, { quickSportDogs: {
  golf: ['On the course, on a leash', 'Clubhouse patio only', 'Not on the course'],
  discgolf: ['On the course, on a leash', 'Pick up after your dog', 'Not on the course'],
  range: ['On a leash', 'Outside only', 'Not on the range'],
  bike: ['On a leash, off the track', 'Outside only', 'Not on the track'],
  skatepark: ['On a leash, outside the park', 'Outside only', 'Not in the park'],
  courts: ['On a leash, outside the courts', 'Outside only', 'Not on the courts'],
  swim: ['Outside the pool area only', 'On a leash', 'Not in the pool area'],
  _: ['On a leash', 'Outside only', 'Not inside'],
}, sportDogEx: {
  golf: 'Dogs welcome on the course on a leash. Please pick up after your dog.',
  discgolf: 'Dogs welcome on the course on a leash. Please pick up after your dog.',
  range: 'Dogs welcome on a leash, outside only.',
  bike: 'Dogs welcome on a leash, off the track.',
  skatepark: 'Dogs welcome on a leash outside the park.',
  courts: 'Dogs welcome on a leash outside the courts.',
  swim: 'Dogs on a leash outside the pool area only.',
  _: 'Dogs welcome outside on a leash, not inside.',
} });
Object.assign(fr.indoor, { quickSportDogs: {
  golf: ['Sur le parcours, en laisse', 'Terrasse du club-house seulement', 'Pas sur le parcours'],
  discgolf: ['Sur le parcours, en laisse', 'Ramassez après votre chien', 'Pas sur le parcours'],
  range: ['En laisse', 'À l’extérieur seulement', 'Pas sur le champ de pratique'],
  bike: ['En laisse, hors de la piste', 'À l’extérieur seulement', 'Pas sur la piste'],
  skatepark: ['En laisse, hors du parc', 'À l’extérieur seulement', 'Pas dans le parc'],
  courts: ['En laisse, hors des terrains', 'À l’extérieur seulement', 'Pas sur les terrains'],
  swim: ['À l’extérieur de l’aire de la piscine seulement', 'En laisse', 'Pas dans l’aire de la piscine'],
  _: ['En laisse', 'À l’extérieur seulement', 'Pas à l’intérieur'],
}, sportDogEx: {
  golf: 'Chiens bienvenus sur le parcours, en laisse. Ramassez après votre chien.',
  discgolf: 'Chiens bienvenus sur le parcours, en laisse. Ramassez après votre chien.',
  range: 'Chiens bienvenus en laisse, à l’extérieur seulement.',
  bike: 'Chiens bienvenus en laisse, hors de la piste.',
  skatepark: 'Chiens bienvenus en laisse, hors du parc.',
  courts: 'Chiens bienvenus en laisse, hors des terrains.',
  swim: 'Chiens en laisse à l’extérieur de l’aire de la piscine seulement.',
  _: 'Chiens bienvenus à l’extérieur en laisse, pas à l’intérieur.',
} });
Object.assign(en.indoor.bringExKinds = en.indoor.bringExKinds || {}, { golfsmall: 'Walk-ons only: no tee times. Pull carts only. Cash in the honour box when the clubhouse is closed.', golfsmallbook: 'Pull carts only. Cash only at the clubhouse.' });
// Sport test 11: a course that books every tee time ahead: an example that doesn't tell visitors tee times are optional.
Object.assign(en.indoor.bringExKinds, { golfahead: 'Dress code: collared shirts, no denim. Cart and club rentals in the pro shop.' });
Object.assign(fr.indoor.bringExKinds = fr.indoor.bringExKinds || {}, { golfahead: 'Code vestimentaire : chemise à col, pas de jeans. Location de voiturettes et de bâtons à la boutique du pro.' });
Object.assign(fr.indoor.bringExKinds = fr.indoor.bringExKinds || {}, { golfsmall: 'Sans réservation seulement : pas d’heures de départ. Chariots à tirer seulement. Comptant dans la boîte de paiement quand le club-house est fermé.', golfsmallbook: 'Chariots à tirer seulement. Comptant seulement au club-house.' });
Object.assign(en.indoor, { webLeadTickets: 'We filled in your tickets page. If your prices are on another page, change it.', researchLine: 'We picked these from what we found online. Untick anything that’s wrong.', noSetHoursHint: 'Shows or classes only? Tap this. Put box office hours in Good to know, like “Box office: Tue–Fri 11–4 and an hour before shows.”',
  ibookQShow: 'Do people need tickets ahead?', ibooksShow: { no: 'Tickets at the door are fine', busy: 'Tickets at the door, but buy ahead for busy shows', ahead: 'Please buy tickets ahead' },
  ibookNeedShow: 'Please tap one: tickets at the door, or buy ahead.',
  tpriceLeadShow: 'Your lowest regular adult ticket. It shows on your card.', tpriceLeadPickShow: 'Your page will say “Tickets from {x}”.', tpriceLabelShow: 'Lowest regular adult ticket, in dollars',
  tpricePhShow: 'Varies by show? Your lowest regular ticket.', tpriceCardShow: 'Tickets from {x}', tpriceRangeLead: 'We’ll show From {x}, your lowest price.', tpriceRangeLeadShow: 'We’ll show “Tickets from {x}”, your lowest price.',
  storyExKinds: { theatre: 'A 443-seat community theatre since 1979, with plays, concerts and comedy nights from September to June.', museum: 'A volunteer-run museum of local history, with a pioneer cabin and hands-on displays for kids.',
    escape: 'A family-run escape room since 2016, with six themed rooms for 2 to 8 players.', spa: 'A small day spa with a eucalyptus steam room, a cedar sauna and massage by appointment.',
    climbing: 'A bouldering gym with new problems every week, a kids’ wall and gear to rent.', general: 'A local, family-run place since 2010. Friendly staff and something for every age.',
    classes: 'A sunny pottery studio: drop in to paint a mug, or sign up for a wheel class. We glaze and fire your pieces for you.',
    gallery: 'A downtown gallery showing Okanagan painters and sculptors, with a new exhibition every month. Most of the art is for sale.',
    // Indoor test 8 (2026-11-19): every kind has its own story and Known for examples.
    cinema: 'An independent two-screen cinema since 1948, showing new releases, classics and kids’ matinees, with real butter on the popcorn.', pool: 'A community aquatic centre with a lap pool, a leisure pool with a lazy river and a waterslide, and swim lessons for every age.', games: 'An arcade with 60 games, two VR stations and a laser tag arena. Great for birthdays and rainy days.', bowling: 'Five-pin bowling since 1962: 24 lanes, cosmic bowling on weekends, an arcade corner and a licensed lounge.', kids: 'An indoor playground for kids 0 to 12, with a three-level play structure, a toddler zone and a café for parents.', curling: 'A friendly curling club with four sheets of ice, learn-to-curl nights for beginners and a lounge over the ice.', yoga: 'A bright yoga studio with hot and gentle classes, beginner series and a drop-in rate for visitors.', casino: 'A casino with slots, table games and a live poker room, plus a restaurant and shows on weekends. 19+.', library: 'A public library branch with free Wi-Fi, story time for kids and quiet study space. Visitors welcome.' },
  knownExKinds: { gallery: 'Local painters and sculptors, with a new show every month', theatre: 'Plays, concerts and comedy nights, Thursday to Saturday at 7:30 PM', museum: 'Local history and a hands-on kids’ corner', escape: 'Six themed rooms, great for birthdays',
    spa: 'Steam room, sauna and massage', climbing: 'Bouldering for all levels, with a kids’ wall', general: 'Friendly, local and great on a rainy day',
    classes: 'Paint-your-own pottery and beginner wheel classes',
    cinema: 'New releases, classic film nights and cheap Tuesdays', pool: 'The lazy river, the waterslide and family swims', games: 'Retro arcade games, VR and laser tag', bowling: 'Cosmic bowling Fri & Sat 9 PM–midnight', kids: 'A three-level play structure and toddler time', curling: 'Learn-to-curl nights and a lounge over the ice', yoga: 'Hot yoga and beginner-friendly classes', casino: 'Live poker and weekend shows', library: 'Story time and a cozy reading room' } });
Object.assign(fr.indoor, { webLeadTickets: 'Nous avons inscrit votre page de billets. Si vos prix sont sur une autre page, changez-la.', researchLine: 'Nous avons choisi ceux-ci d’après ce que nous avons trouvé en ligne. Décochez tout ce qui est faux.', noSetHoursHint: 'Spectacles ou cours seulement? Touchez ceci. Mettez les heures de billetterie dans Bon à savoir, comme « Billetterie : mar.–ven. 11 h–16 h et une heure avant les spectacles. »',
  ibookQShow: 'Faut-il acheter les billets à l’avance?', ibooksShow: { no: 'Billets à la porte, c’est parfait', busy: 'Billets à la porte, mais achetez d’avance pour les spectacles populaires', ahead: 'Achetez vos billets à l’avance' },
  ibookNeedShow: 'Touchez une réponse : billets à la porte, ou d’avance.',
  tpriceLeadShow: 'Votre billet adulte régulier le moins cher. Il paraît sur votre fiche.', tpriceLeadPickShow: 'Votre page indiquera « Billets à partir de {x} ».', tpriceLabelShow: 'Billet adulte régulier le moins cher, en dollars',
  tpricePhShow: 'Ça varie selon le spectacle? Votre billet régulier le moins cher.', tpriceCardShow: 'Billets à partir de {x}', tpriceRangeLead: 'Nous indiquerons À partir de {x}, votre prix le plus bas.', tpriceRangeLeadShow: 'Nous indiquerons « Billets à partir de {x} », votre prix le plus bas.',
  storyExKinds: { theatre: 'Un théâtre communautaire de 443 places depuis 1979 : pièces, concerts et soirées d’humour de septembre à juin.', museum: 'Un musée d’histoire locale tenu par des bénévoles, avec une cabane de pionniers et des activités pour les enfants.',
    escape: 'Un jeu d’évasion familial depuis 2016, avec six salles thématiques pour 2 à 8 joueurs.', spa: 'Un petit spa de jour avec bain de vapeur à l’eucalyptus, sauna de cèdre et massages sur rendez-vous.',
    climbing: 'Un centre de bloc avec de nouveaux problèmes chaque semaine, un mur pour enfants et de l’équipement à louer.', general: 'Un endroit local et familial depuis 2010. Une équipe accueillante et quelque chose pour tous les âges.',
    classes: 'Un atelier de poterie ensoleillé : passez peindre une tasse, ou inscrivez-vous à un cours de tour. Nous émaillons et cuisons vos pièces.',
    gallery: 'Une galerie du centre-ville qui expose des peintres et sculpteurs de l’Okanagan, avec une nouvelle exposition chaque mois. La plupart des œuvres sont à vendre.',
    cinema: 'Un cinéma indépendant de deux salles depuis 1948 : nouveautés, classiques et matinées pour enfants, avec du vrai beurre sur le maïs soufflé.', pool: 'Un centre aquatique communautaire avec un bassin de longueurs, une piscine récréative avec rivière paresseuse et glissade d’eau, et des cours de natation pour tous les âges.', games: 'Une arcade de 60 jeux, deux postes de réalité virtuelle et une arène de laser tag. Parfait pour les anniversaires et les jours de pluie.', bowling: 'Des petites quilles depuis 1962 : 24 allées, des quilles cosmiques la fin de semaine, un coin arcade et un salon avec permis d’alcool.', kids: 'Une aire de jeux intérieure pour les 0 à 12 ans, avec une structure sur trois niveaux, un coin pour les tout-petits et un café pour les parents.', curling: 'Un club de curling sympathique avec quatre pistes, des soirées d’initiation pour débutants et un salon qui donne sur la glace.', yoga: 'Un studio de yoga lumineux avec des cours chauds et doux, des séries pour débutants et un tarif à la séance pour les visiteurs.', casino: 'Un casino avec machines à sous, tables de jeu et salle de poker, un restaurant et des spectacles la fin de semaine. 19 ans et plus.', library: 'Une succursale de bibliothèque publique avec Wi-Fi gratuit, l’heure du conte pour les enfants et des espaces d’étude calmes. Visiteurs bienvenus.' },
  knownExKinds: { gallery: 'Des peintres et sculpteurs d’ici, avec une nouvelle exposition chaque mois', theatre: 'Pièces, concerts et soirées d’humour, du jeudi au samedi à 19 h 30', museum: 'L’histoire locale et un coin pour les enfants', escape: 'Six salles thématiques, idéal pour les anniversaires',
    spa: 'Bain de vapeur, sauna et massages', climbing: 'Du bloc pour tous les niveaux, avec un mur pour enfants', general: 'Accueillant, local et parfait un jour de pluie',
    classes: 'La poterie à peindre soi-même et des cours de tour pour débutants',
    cinema: 'Nouveautés, soirées de classiques et mardis à prix réduit', pool: 'La rivière paresseuse, la glissade d’eau et les bains familiaux', games: 'Jeux d’arcade rétro, réalité virtuelle et laser tag', bowling: 'Quilles cosmiques ven. et sam. de 21 h à minuit', kids: 'Une structure de jeux sur trois niveaux et le temps des tout-petits', curling: 'Les soirées d’initiation et un salon qui donne sur la glace', yoga: 'Le yoga chaud et des cours pour débutants', casino: 'Le poker et les spectacles de fin de semaine', library: 'L’heure du conte et une salle de lecture chaleureuse' } });
// Indoor test 1 (2026-11-19; Margaret: "I don't speak French, do I have to update the French description"): the
// finish screen's French line says it's optional and we translate it.
// Indoor test 7 (2026-11-19): the booking link folds behind this for a walk-in place.
Object.assign(en.indoor, { haveBookPage: 'Have a booking page?' });
// Indoor test 14 (2026-11-19): research lines her answers made wrong, asked about on the next screen.
Object.assign(en.indoor, { staleHead: 'We also had this from online', staleLead: 'It doesn’t match your answers or may be out of date, so it’s off your page until you say.', staleQ: 'We also had: “{x}” Still right?', staleKeep: 'Keep', staleRemove: 'Remove', staleKept: 'Kept. It’s back on your page.', staleGone: 'Removed from your page.' });
Object.assign(fr.indoor, { staleHead: 'Nous avions aussi ceci, trouvé en ligne', staleLead: 'Ça ne correspond pas à vos réponses ou ce n’est peut-être plus à jour, donc c’est retiré de votre page jusqu’à ce que vous le disiez.', staleQ: 'Nous avions aussi : « {x} » Est-ce toujours vrai?', staleKeep: 'Garder', staleRemove: 'Retirer', staleKept: 'Gardé. C’est de retour sur votre page.', staleGone: 'Retiré de votre page.' });
Object.assign(fr.indoor, { haveBookPage: 'Vous avez une page de réservation?' });
// Indoor test 9 (2026-11-19; Melissa's walk-in play centre: the Book button was for party rooms): with Walk-ins welcome, the
// link box is for parties or groups, and the page's button says "Book a party" when the link or Groups line is about parties.
// Indoor test 19 (2026-11-19; Priyanka, kids 0 to 10): a kids' place's hint under From what age? (All ages is pre-picked).
Object.assign(en.indoor, { tageKidsHint: 'For kids up to an age, like 0 to 10? Say it in your story.' });
Object.assign(fr.indoor, { tageKidsHint: 'Pour les enfants jusqu’à un certain âge, comme de 0 à 10 ans? Dites-le dans votre histoire.' });
Object.assign(en.indoor, { tbookQParty: 'Party or group booking link (optional)', tbookLeadParty: 'It puts a Book button on your page (“Book a party” when it’s for parties).' });
Object.assign(fr.indoor, { tbookQParty: 'Lien de réservation de fête ou de groupe (facultatif)', tbookLeadParty: 'Il ajoute un bouton Réserver à votre page (« Réserver une fête » si c’est pour les fêtes).' });
// Indoor test 13 (2026-11-19; Dan's cinema: "Walk-ins welcome" folded his showtimes link away, then titled it a party link):
// a ticketed kind's and a class kind's link box keeps its own title under any booking answer, and says which button it makes.
Object.assign(en.indoor, { tbookQShows: 'Your showtimes or tickets link', tbookLeadShows: 'It puts a Showtimes & tickets button on your page.', tbookQClass: 'Your class schedule link', tbookLeadClass: 'It puts a Class schedule button on your page.', tbookLeadVisit: 'It puts a Book a visit button on your page (“Book a party” when the link is your party page).' });
Object.assign(fr.indoor, { tbookQShows: 'Votre lien d’horaires ou de billets', tbookLeadShows: 'Il ajoute un bouton Horaires et billets à votre page.', tbookQClass: 'Votre lien d’horaire des cours', tbookLeadClass: 'Il ajoute un bouton Horaire des cours à votre page.', tbookLeadVisit: 'Il ajoute un bouton Réserver une visite à votre page (« Réserver une fête » si le lien est votre page de fêtes).' });
Object.assign(en.indoor, { frDescOld: 'Optional: we translate your story into French for you. Speak French?', frDescGo: 'Check the French yourself' });
Object.assign(fr.indoor, { frDescOld: 'Facultatif : nous traduisons votre histoire en français pour vous. Vous parlez français?', frDescGo: 'Vérifiez le français vous-même' });
// Good to know quick answers for indoor places, and the Groups line's. Presets: the page shows each in its own language.
// Indoor test 1 (2026-11-19; Margaret's museum was offered grip socks and a waiver): the Good to know chips follow the main
// kind (good_to_know_kinds: arts = museums, galleries, libraries; active = climbing, trampolines, play centres, pools;
// spa = spas and yoga; general = the rest). No more chips than before on any screen (7 at most).
en.indoor.quick = Object.assign({}, en.quick, {
  good_to_know: ['Grip socks required', 'Lockers available', 'Waiver to sign before you play', 'Book ahead on weekends', 'Free parking on site', 'Café or snack bar on site', 'Arrive 15 minutes early'],
  good_to_know_kinds: {
    arts: ['Free on the first Sunday', 'Gift shop', 'Bags can be left at the desk', 'Guided tours on request', 'No flash photography', 'Free parking on site', 'Café or snack bar on site'],
    // Indoor test 7 (2026-11-19; Robert, a commercial gallery, was offered a museum's chips): a gallery's own set.
    gallery: ['Most art is for sale', 'We can ship your purchase', 'New exhibition every month', 'Gift shop', 'Guided tours on request', 'No flash photography', 'Free parking on site'],
    active: ['Grip socks required', 'Waiver to sign before you play', 'Lockers available', 'Book ahead on weekends', 'Free parking on site', 'Café or snack bar on site', 'Arrive 15 minutes early'],
    // Indoor test 9 (2026-11-19; Melissa's play centre): a kids' place's own café chip (the same chips otherwise).
    kids: ['Grip socks required', 'Waiver to sign before you play', 'Lockers available', 'Book ahead on weekends', 'Free parking on site', 'Coffee for parents', 'Arrive 15 minutes early'],
    spa: ['Arrive 15 minutes early', 'Bring a swimsuit', 'Robes and towels provided', 'Lockers available', 'Book ahead on weekends', 'Free parking on site', 'Café or snack bar on site'],
    general: ['Arrive 15 minutes early', 'Book ahead on weekends', 'Lockers available', 'Free parking on site', 'Café or snack bar on site'],
    // Indoor test 6 (2026-11-19): theatres and cinemas (no lockers), pools (no grip socks or waiver), and class studios.
    shows: ['Arrive 15 minutes early', 'Book ahead on weekends', 'Free parking on site', 'Café or snack bar on site'],
    // Indoor test 13 (2026-11-19; Dan's cinema): a concession stand, not a café.
    cinema: ['Arrive 15 minutes early', 'Book ahead on weekends', 'Free parking on site', 'Concession stand'],
    pool: ['Bring a swimsuit', 'Lockers available', 'Arrive 15 minutes early', 'Free parking on site', 'Café or snack bar on site'],
    classes: ['Wear clothes that can get messy', 'Pieces ready in about a week', 'Book ahead on weekends', 'Free parking on site', 'Arrive 15 minutes early'],
    // Indoor test 8 (2026-11-19; Gary's bowling centre had the generic chips): leagues, the lounge and bumpers.
    bowling: ['Leagues on weeknights: call ahead', 'Licensed lounge', 'Bumpers for kids', 'Book ahead on weekends', 'Free parking on site', 'Café or snack bar on site'],
    // Indoor test 12 (2026-11-19; Jess's hot yoga studio was offered a café, lockers and "Book ahead on weekends"): yoga and
    // fitness studios' own set.
    yoga: ['Bring water and a towel', 'Mats to rent', 'Arrive 15 minutes early', 'Free parking on site'],
  },
  groups: ['Birthday parties with a private room', 'School groups welcome', 'Private bookings on request'],
});
fr.indoor.quick = Object.assign({}, fr.quick, {
  good_to_know: ['Chaussettes antidérapantes obligatoires', 'Casiers offerts', 'Décharge à signer avant de jouer', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place', 'Arrivez 15 minutes d’avance'],
  good_to_know_kinds: {
    arts: ['Gratuit le premier dimanche', 'Boutique sur place', 'Sacs à laisser à l’accueil', 'Visites guidées sur demande', 'Photos sans flash', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place'],
    gallery: ['La plupart des œuvres sont à vendre', 'Nous pouvons expédier votre achat', 'Nouvelle exposition chaque mois', 'Boutique sur place', 'Visites guidées sur demande', 'Photos sans flash', 'Stationnement gratuit sur place'],
    active: ['Chaussettes antidérapantes obligatoires', 'Décharge à signer avant de jouer', 'Casiers offerts', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place', 'Arrivez 15 minutes d’avance'],
    kids: ['Chaussettes antidérapantes obligatoires', 'Décharge à signer avant de jouer', 'Casiers offerts', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Café pour les parents', 'Arrivez 15 minutes d’avance'],
    spa: ['Arrivez 15 minutes d’avance', 'Apportez votre maillot', 'Peignoirs et serviettes fournis', 'Casiers offerts', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place'],
    general: ['Arrivez 15 minutes d’avance', 'Réservez pour les fins de semaine', 'Casiers offerts', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place'],
    shows: ['Arrivez 15 minutes d’avance', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place'],
    cinema: ['Arrivez 15 minutes d’avance', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Comptoir de friandises'],
    pool: ['Apportez votre maillot', 'Casiers offerts', 'Arrivez 15 minutes d’avance', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place'],
    classes: ['Portez des vêtements qui peuvent se salir', 'Pièces prêtes en une semaine environ', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Arrivez 15 minutes d’avance'],
    bowling: ['Ligues en semaine : appelez avant', 'Salon avec permis d’alcool', 'Bandes pour les enfants', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Café ou casse-croûte sur place'],
    yoga: ['Apportez de l’eau et une serviette', 'Tapis à louer', 'Arrivez 15 minutes d’avance', 'Stationnement gratuit sur place'],
  },
  groups: ['Fêtes d’anniversaire avec salle privée', 'Groupes scolaires bienvenus', 'Réservations privées sur demande'],
});
// Indoor test 4 (2026-11-19; Lauren, a day spa: "Adult price" with no placeholder, "The price for one adult", birthday and
// school chips, a theatre's box office hint). The setup's words by the main kind, from indoor-kinds.js: the Price screen's
// label, placeholder, lead and preview, Your prices' lead and the tickets/booking page line, the Groups lead, example and
// its three chips (the same number as before), and the box office hint only for theatres and classes. The setup lays
// these over the indoor words for the kind picked (owner-setup-client.js kindWords). The old three Groups chips stay in
// quick.groups so lines saved with them still show in French.
// Sports & recreation and golf (2026-11-20, the sport easy setup; Dayton: "keep this nice and easy for businesses to do
// and not overwhelming for them"). The indoor screens in sport words: golf courses, simulators, ranges and mini golf,
// arenas, skate parks, disc golf, BMX tracks, outdoor pools, courts, ski lessons and sports centres. The same 7 essentials
// and 6 optional tiles; no new fields. Each sport kind's own chips and examples sit in the indoor tables too (their keys
// never repeat an indoor one), so Help's chip lists read them the same way.
// Sport test 6: the hours screen's line for kinds whose public times change (the page then says "check the schedule").
const SPORT_TIMES_HINTS = {
  rink: ['Public skate times change week to week? Enter the hours the building is open; your page will say to check the schedule.', 'L’horaire du patinage libre change d’une semaine à l’autre? Entrez les heures d’ouverture du bâtiment; votre page dira de vérifier l’horaire.'],
  swim: ['Public swim times change week to week? Enter the hours the pool is open; your page will say to check the schedule.', 'L’horaire des bains libres change d’une semaine à l’autre? Entrez les heures d’ouverture de la piscine; votre page dira de vérifier l’horaire.'],
  sportsctr: ['Drop-in times change week to week? Enter the hours the building is open; your page will say to check the schedule.', 'L’horaire des activités libres change d’une semaine à l’autre? Entrez les heures d’ouverture du bâtiment; votre page dira de vérifier l’horaire.'],
};
(function sportWords() {
  Object.assign(en.indoor.quick.good_to_know_kinds, {
    golf: ['Tee times recommended', 'Cart and club rentals', 'Pro shop', 'Restaurant and patio on site', 'Dress code: collared shirts', 'Driving range on site', 'Free parking on site'],
    simgolf: ['Book a bay ahead', 'Clubs to borrow', 'Food and drinks on site', 'Lessons available', 'Free parking on site'],
    range: ['Balls and clubs to rent', 'Covered stalls', 'Lessons available', 'Lit for evening play', 'Free parking on site'],
    snow: ['Book lessons ahead', 'Rentals available', 'Lift ticket not included', 'Meet at the ski school sign', 'Dress for the weather'],
    rink: ['Skate rentals', 'Helmets for kids', 'Public skate times change: check the schedule', 'Skate aids for beginners', 'Free parking on site', 'Concession stand'],
    swim: ['Bring a swimsuit and a towel', 'Lifeguards on duty', 'Kids under 8 with an adult in the water', 'Change rooms', 'Shade and picnic area', 'Free parking on site'],
    skate: ['Helmets recommended', 'Bikes and scooters welcome', 'Lit in the evening', 'Washrooms nearby', 'Free parking on site'],
    bike: ['Helmets required', 'Closed during race nights', 'Bike rentals nearby', 'Washrooms nearby', 'Free parking on site'],
    courts: ['First come, first served', 'Book a court for evenings', 'Bring your own racquet or paddle', 'Lit in the evening', 'Free parking on site'],
    discgolf: ['Free to play', 'Bring your own discs', 'Course map at the first tee', 'Washrooms nearby', 'Free parking on site'],
    sportsctr: ['Lockers available', 'Bring indoor shoes', 'Drop-in times change: check the schedule', 'Free parking on site', 'Concession stand'],
    climbgym: ['Waiver to sign before you climb', 'Shoes and harnesses to rent', 'Intro lesson for first-timers', 'Lockers available', 'Free parking on site'],
    sportgen: ['Book ahead on weekends', 'Rentals available', 'Arrive 15 minutes early', 'Free parking on site', 'Washrooms on site'],
    golfsmall: ['Walk-ons only: no tee times', 'Pull carts only', 'Cash only', 'Honour box when the clubhouse is closed', 'Cart and club rentals', 'Restaurant and patio on site', 'Free parking on site'],
  });
  Object.assign(fr.indoor.quick.good_to_know_kinds, {
    golf: ['Heures de départ conseillées', 'Location de voiturettes et de bâtons', 'Boutique du pro', 'Restaurant et terrasse sur place', 'Code vestimentaire : chemise à col', 'Champ de pratique sur place', 'Stationnement gratuit sur place'],
    simgolf: ['Réservez une baie à l’avance', 'Bâtons à emprunter', 'Nourriture et boissons sur place', 'Cours offerts', 'Stationnement gratuit sur place'],
    range: ['Balles et bâtons à louer', 'Postes couverts', 'Cours offerts', 'Éclairé le soir', 'Stationnement gratuit sur place'],
    snow: ['Réservez les cours à l’avance', 'Location sur place', 'Billet de remontée non compris', 'Rendez-vous au panneau de l’école de ski', 'Habillez-vous selon la météo'],
    rink: ['Location de patins', 'Casque pour les enfants', 'Les heures de patinage libre changent : voyez l’horaire', 'Aides au patinage pour débutants', 'Stationnement gratuit sur place', 'Comptoir de friandises'],
    swim: ['Apportez votre maillot et une serviette', 'Sauveteurs en service', 'Moins de 8 ans avec un adulte dans l’eau', 'Vestiaires', 'Ombre et aire de pique-nique', 'Stationnement gratuit sur place'],
    skate: ['Casque conseillé', 'Vélos et trottinettes bienvenus', 'Éclairé le soir', 'Toilettes à proximité', 'Stationnement gratuit sur place'],
    bike: ['Casque obligatoire', 'Fermé pendant les soirées de course', 'Location de vélos à proximité', 'Toilettes à proximité', 'Stationnement gratuit sur place'],
    courts: ['Premier arrivé, premier servi', 'Réservez un terrain le soir', 'Apportez votre raquette', 'Éclairé le soir', 'Stationnement gratuit sur place'],
    discgolf: ['Gratuit', 'Apportez vos disques', 'Carte du parcours au premier départ', 'Toilettes à proximité', 'Stationnement gratuit sur place'],
    sportsctr: ['Casiers offerts', 'Apportez des souliers d’intérieur', 'Les heures libres changent : voyez l’horaire', 'Stationnement gratuit sur place', 'Comptoir de friandises'],
    climbgym: ['Décharge à signer avant de grimper', 'Chaussons et baudriers à louer', 'Cours d’initiation pour débutants', 'Casiers offerts', 'Stationnement gratuit sur place'],
    sportgen: ['Réservez pour les fins de semaine', 'Location sur place', 'Arrivez 15 minutes d’avance', 'Stationnement gratuit sur place', 'Toilettes sur place'],
    golfsmall: ['Sans réservation seulement : pas d’heures de départ', 'Chariots à tirer seulement', 'Comptant seulement', 'Boîte de paiement quand le club-house est fermé', 'Location de voiturettes et de bâtons', 'Restaurant et terrasse sur place', 'Stationnement gratuit sur place'],
  });
  Object.assign(en.indoor.bringExKinds, { golf: 'Tee times recommended on weekends. Cart and club rentals in the pro shop.', simgolf: 'Book a bay ahead for evenings. Bring your own clubs or rent ours.', range: 'Balls and clubs to rent. Covered stalls when it rains.',
    snow: 'Book lessons ahead at Christmas and spring break. Meet at the ski school sign 15 minutes early.', rink: 'Skate rentals at the front desk. Public skate times change with hockey games: check the schedule.', swim: 'Bring a swimsuit and a towel. Lifeguards on duty during public swims.',
    skate: 'Helmets recommended. Lit until 10 PM.', bike: 'Helmets required. The track is closed to the public during race nights.', courts: 'First come, first served. Bring your own racquet or paddle.', discgolf: 'Free to play. Course map at the first tee.',
    sportsctr: 'Bring indoor shoes. Drop-in times change: check the schedule.', climbgym: 'Sign the waiver online before you come. Shoes and harnesses to rent at the front desk.', sportgen: 'Arrive 15 minutes early. Free parking on site.' });
  Object.assign(fr.indoor.bringExKinds, { golf: 'Heures de départ conseillées la fin de semaine. Location de voiturettes et de bâtons à la boutique du pro.', simgolf: 'Réservez une baie à l’avance le soir. Apportez vos bâtons ou louez les nôtres.', range: 'Balles et bâtons à louer. Postes couverts quand il pleut.',
    snow: 'Réservez les cours à l’avance à Noël et à la relâche. Rendez-vous au panneau de l’école de ski 15 minutes d’avance.', rink: 'Location de patins à l’accueil. Les heures de patinage libre changent selon les matchs : voyez l’horaire.', swim: 'Apportez votre maillot et une serviette. Sauveteurs en service pendant les bains libres.',
    skate: 'Casque conseillé. Éclairé jusqu’à 22 h.', bike: 'Casque obligatoire. La piste est fermée au public pendant les soirées de course.', courts: 'Premier arrivé, premier servi. Apportez votre raquette.', discgolf: 'Gratuit. Carte du parcours au premier départ.',
    sportsctr: 'Apportez des souliers d’intérieur. Les heures libres changent : voyez l’horaire.', climbgym: 'Signez la décharge en ligne avant de venir. Chaussons et baudriers à louer à l’accueil.', sportgen: 'Arrivez 15 minutes d’avance. Stationnement gratuit sur place.' });
  Object.assign(en.indoor.storyExKinds, { golf: 'A family-run 18-hole course since 1990, with lake views from the back nine and a patio for after your round.', simgolf: 'Four TrackMan bays, 300 courses to play, lessons with a PGA pro and food and drinks while you play.',
    range: 'A grass driving range with covered stalls, a putting green and an 18-hole mini golf course for the kids.', skischool: 'Ski and snowboard lessons for every age, from first-timers to experts, with kids’ day camps all winter.',
    rink: 'Our community arena: public skating, drop-in hockey and skate rentals from October to March.', swim: 'An outdoor pool with a waterslide and a spray park, open daily in summer with lifeguards on duty.',
    skatepark: 'A concrete skate park with a bowl and a street section, lit in the evening, free and open to everyone.', bike: 'A club-run BMX track with race nights in summer and learn-to-ride clinics for kids.',
    courts: 'Six lit courts for tennis and pickleball, free to play, with drop-in nights all summer.', discgolf: 'An 18-hole disc golf course through the trees, free to play, with a map at the first tee.',
    sportsctr: 'Our community sports centre: a gym, an arena and drop-in sports for every age.', sportgen: 'A local, family-run place since 2010. Friendly staff and something for every age.' });
  Object.assign(fr.indoor.storyExKinds, { golf: 'Un parcours familial de 18 trous depuis 1990, avec vue sur le lac au retour et une terrasse pour après la partie.', simgolf: 'Quatre baies TrackMan, 300 parcours à jouer, des cours avec un pro de la PGA, et à manger et à boire pendant que vous jouez.',
    range: 'Un champ de pratique sur gazon avec des postes couverts, un vert d’exercice et un mini-golf de 18 trous pour les enfants.', skischool: 'Des cours de ski et de planche pour tous les âges, des débutants aux experts, avec des camps de jour pour enfants tout l’hiver.',
    rink: 'Notre aréna communautaire : patinage libre, hockey libre et location de patins d’octobre à mars.', swim: 'Une piscine extérieure avec glissade d’eau et jeux d’eau, ouverte tous les jours l’été avec des sauveteurs en service.',
    skatepark: 'Un planchodrome en béton avec un bol et une section de rue, éclairé le soir, gratuit et ouvert à tous.', bike: 'Une piste de BMX gérée par un club, avec des soirées de course l’été et des cliniques d’initiation pour les enfants.',
    courts: 'Six terrains éclairés pour le tennis et le pickleball, gratuits, avec du jeu libre tout l’été.', discgolf: 'Un parcours de disque-golf de 18 trous dans les arbres, gratuit, avec une carte au premier départ.',
    sportsctr: 'Notre centre sportif communautaire : un gymnase, un aréna et des sports libres pour tous les âges.', sportgen: 'Un endroit local et familial depuis 2010. Une équipe accueillante et quelque chose pour tous les âges.' });
  Object.assign(en.indoor.knownExKinds, { golf: 'Lake views from every hole on the back nine', simgolf: 'TrackMan bays and lessons with a PGA pro', range: 'Covered stalls and 18 holes of mini golf', skischool: 'Kids’ day camps and first-timer lessons',
    rink: 'Family skates on Sunday afternoons', swim: 'The waterslide and the spray park', skatepark: 'The bowl and the street section', bike: 'Thursday race nights in summer', courts: 'Drop-in pickleball every weekday morning',
    discgolf: '18 holes through the pines', sportsctr: 'Drop-in sports for every age', sportgen: 'Friendly, local and fun for the whole family' });
  Object.assign(fr.indoor.knownExKinds, { golf: 'Vue sur le lac de chaque trou au retour', simgolf: 'Les baies TrackMan et les cours avec un pro de la PGA', range: 'Les postes couverts et les 18 trous de mini-golf', skischool: 'Les camps de jour pour enfants et les cours pour débutants',
    rink: 'Le patinage familial le dimanche après-midi', swim: 'La glissade d’eau et les jeux d’eau', skatepark: 'Le bol et la section de rue', bike: 'Les soirées de course du jeudi l’été', courts: 'Le pickleball libre chaque matin de semaine',
    discgolf: '18 trous dans les pins', sportsctr: 'Des sports libres pour tous les âges', sportgen: 'Accueillant, local et amusant pour toute la famille' });
})();
// Outdoor businesses (2026-11-23): each outdoor kind's own chips and examples, in the indoor tables like the sport kinds'
// (their keys never repeat an indoor or sport one), so the setup screens and Help read them the same way.
(function outdoorWords() {
  Object.assign(en.indoor.quick.good_to_know_kinds, {
    camp: ['Book sites ahead for summer weekends', 'Power and water hookups', 'Check-in after 2 PM', 'Quiet hours 10 PM to 7 AM', 'Dogs on a leash', 'Firewood for sale', 'Showers and laundry', 'Lake access'],
    waterrent: ['Life jackets included', 'Boat licence needed for motorboats', 'Deposit and ID needed', 'Book ahead on weekends', 'Free parking on site'],
    skihill: ['Buy lift tickets online to save', 'Rentals and lessons on site', 'Night skiing on some evenings', 'Check the snow report', 'Free parking on site'],
    nature: ['Gift shop', 'Wheelchair-friendly paths', 'Bring water and a hat', 'Guided walks at set times', 'Free parking on site'],
    adventurepark: ['Waiver to sign before you start', 'Closed-toe shoes required', 'Minimum age and height', 'Book ahead on weekends', 'Free parking on site'],
    waterpark: ['Bring a swimsuit and a towel', 'Lifeguards on duty', 'Lockers available', 'Food and drinks on site', 'Free parking on site'],
    airsport: ['Weather can move your booking', 'Weight limits apply', 'Book ahead', 'Arrive 30 minutes early', 'Photos and video to buy'],
    horse: ['Closed-toe shoes or boots', 'Helmets provided', 'Weight limit applies', 'Book ahead', 'Minimum age applies'],
    farm: ['U-pick in season', 'Farm market on site', 'Petting animals', 'Café or snack bar on site', 'Free parking on site'],
    market: ['Rain or shine', 'Bring your own bags', 'Cash and cards', 'Dogs on a leash', 'Free parking nearby'],
    outdoorgen: ['Book ahead on weekends', 'Free parking on site', 'Bring sunscreen and water', 'Washrooms on site', 'Dress for the weather'],
  });
  Object.assign(fr.indoor.quick.good_to_know_kinds, {
    camp: ['Réservez votre emplacement pour les fins de semaine d’été', 'Branchements d’eau et d’électricité', 'Arrivée après 14 h', 'Heures de silence de 22 h à 7 h', 'Chiens en laisse', 'Bois de chauffage en vente', 'Douches et buanderie', 'Accès au lac'],
    waterrent: ['Gilets de sauvetage inclus', 'Permis de bateau requis pour les bateaux à moteur', 'Dépôt et pièce d’identité requis', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place'],
    skihill: ['Achetez vos billets en ligne pour économiser', 'Location et cours sur place', 'Ski de soirée certains soirs', 'Consultez le bulletin de neige', 'Stationnement gratuit sur place'],
    nature: ['Boutique', 'Sentiers accessibles en fauteuil roulant', 'Apportez de l’eau et un chapeau', 'Visites guidées à heures fixes', 'Stationnement gratuit sur place'],
    adventurepark: ['Décharge à signer avant de commencer', 'Chaussures fermées obligatoires', 'Âge et taille minimums', 'Réservez pour les fins de semaine', 'Stationnement gratuit sur place'],
    waterpark: ['Apportez votre maillot et une serviette', 'Sauveteurs en service', 'Casiers offerts', 'À manger et à boire sur place', 'Stationnement gratuit sur place'],
    airsport: ['La météo peut déplacer votre réservation', 'Limites de poids', 'Réservez à l’avance', 'Arrivez 30 minutes d’avance', 'Photos et vidéos en vente'],
    horse: ['Chaussures fermées ou bottes', 'Casques fournis', 'Limite de poids', 'Réservez à l’avance', 'Âge minimum'],
    farm: ['Autocueillette en saison', 'Marché à la ferme', 'Animaux à caresser', 'Café ou casse-croûte sur place', 'Stationnement gratuit sur place'],
    market: ['Beau temps, mauvais temps', 'Apportez vos sacs', 'Comptant et cartes', 'Chiens en laisse', 'Stationnement gratuit à proximité'],
    outdoorgen: ['Réservez pour les fins de semaine', 'Stationnement gratuit sur place', 'Apportez de la crème solaire et de l’eau', 'Toilettes sur place', 'Habillez-vous selon la météo'],
  });
  Object.assign(en.indoor.bringExKinds, {
    camp: 'Book summer weekends ahead. Check-in after 2 PM, checkout by 11 AM. Firewood for sale at the office.',
    waterrent: 'Life jackets included. Bring ID and a card for the deposit. A boat licence is needed for motorboats.',
    skihill: 'Buy lift tickets online to save. Rentals and lessons at the base. Check the snow report before you drive up.',
    nature: 'Bring water and a hat in summer. Guided walks at 10 AM and 2 PM. The gift shop takes cards.',
    adventurepark: 'Closed-toe shoes required. Sign the waiver online before you come. Kids must be 7 or older.',
    waterpark: 'Bring a swimsuit and a towel. Lockers by the entrance. Lifeguards on duty all day.',
    airsport: 'Weather can move your booking: we’ll call you. Weight limit 230 lb. Arrive 30 minutes early.',
    horse: 'Wear long pants and closed-toe shoes. Helmets provided. Riders must be 8 or older.',
    farm: 'U-pick cherries in July, apples in September. Bring a hat. The farm market is open every day.',
    market: 'Rain or shine. Bring your own bags. Most vendors take cards.',
    outdoorgen: 'Bring sunscreen and water. Free parking on site.',
  });
  Object.assign(fr.indoor.bringExKinds, {
    camp: 'Réservez les fins de semaine d’été à l’avance. Arrivée après 14 h, départ avant 11 h. Bois de chauffage en vente au bureau.',
    waterrent: 'Gilets de sauvetage inclus. Apportez une pièce d’identité et une carte pour le dépôt. Permis requis pour les bateaux à moteur.',
    skihill: 'Achetez vos billets en ligne pour économiser. Location et cours au pied des pentes. Consultez le bulletin de neige avant de monter.',
    nature: 'Apportez de l’eau et un chapeau l’été. Visites guidées à 10 h et 14 h. La boutique accepte les cartes.',
    adventurepark: 'Chaussures fermées obligatoires. Signez la décharge en ligne avant de venir. Les enfants doivent avoir 7 ans ou plus.',
    waterpark: 'Apportez votre maillot et une serviette. Casiers à l’entrée. Sauveteurs en service toute la journée.',
    airsport: 'La météo peut déplacer votre réservation : nous vous appellerons. Limite de poids de 230 lb. Arrivez 30 minutes d’avance.',
    horse: 'Portez un pantalon long et des chaussures fermées. Casques fournis. Les cavaliers doivent avoir 8 ans ou plus.',
    farm: 'Autocueillette de cerises en juillet, de pommes en septembre. Apportez un chapeau. Le marché à la ferme est ouvert tous les jours.',
    market: 'Beau temps, mauvais temps. Apportez vos sacs. La plupart des marchands acceptent les cartes.',
    outdoorgen: 'Apportez de la crème solaire et de l’eau. Stationnement gratuit sur place.',
  });
  Object.assign(en.indoor.storyExKinds, {
    camp: 'A family-run campground on the lake since 1972, with tent and RV sites, a sandy beach and a boat launch.',
    waterrent: 'Paddleboards, kayaks and boats to rent right on the beach, with a quick lesson before you head out.',
    skihill: 'A family ski hill with 40 runs, night skiing on Fridays and a ski school for first-timers.',
    nature: 'A desert nature centre with a boardwalk trail, live animals and guided walks every day in summer.',
    adventurepark: 'Ziplines and treetop rope courses in the forest, for kids 7 and up and their grown-ups.',
    waterpark: 'A waterpark with eight slides, a lazy river and a splash zone for little ones, open all summer.',
    airsport: 'Tandem skydives over the valley with instructors who have made thousands of jumps. No experience needed.',
    horse: 'Trail rides through the hills on calm, well-trained horses, for beginners and experienced riders.',
    farm: 'A fourth-generation family farm with u-pick fruit, a farm market and a petting zoo for the kids.',
    market: 'More than 100 local farmers, bakers and makers every Saturday morning from April to October.',
    outdoorgen: 'A local, family-run place outdoors, with something for every age.',
  });
  Object.assign(fr.indoor.storyExKinds, {
    camp: 'Un camping familial au bord du lac depuis 1972, avec des emplacements pour tentes et VR, une plage de sable et une rampe de mise à l’eau.',
    waterrent: 'Des planches à pagaie, des kayaks et des bateaux à louer directement sur la plage, avec une petite leçon avant de partir.',
    skihill: 'Une station de ski familiale avec 40 pistes, du ski de soirée le vendredi et une école de ski pour les débutants.',
    nature: 'Un centre de la nature dans le désert, avec un sentier sur trottoir de bois, des animaux vivants et des visites guidées tous les jours l’été.',
    adventurepark: 'Des tyroliennes et des parcours d’hébertisme dans les arbres, pour les enfants de 7 ans et plus et leurs parents.',
    waterpark: 'Un parc aquatique avec huit glissades, une rivière tranquille et une zone de jeux d’eau pour les petits, ouvert tout l’été.',
    airsport: 'Des sauts en parachute en tandem au-dessus de la vallée, avec des instructeurs qui ont fait des milliers de sauts. Aucune expérience requise.',
    horse: 'Des randonnées à cheval dans les collines sur des chevaux calmes et bien dressés, pour débutants et cavaliers d’expérience.',
    farm: 'Une ferme familiale de quatrième génération avec autocueillette, marché à la ferme et mini-ferme pour les enfants.',
    market: 'Plus de 100 fermiers, boulangers et artisans d’ici chaque samedi matin, d’avril à octobre.',
    outdoorgen: 'Un endroit familial en plein air, avec quelque chose pour tous les âges.',
  });
  Object.assign(en.indoor.knownExKinds, {
    camp: 'Lakefront sites and a sandy beach', waterrent: 'Sunset paddles on calm water', skihill: 'Night skiing and friendly lift lines',
    nature: 'The boardwalk trail and the rattlesnakes', adventurepark: 'The longest zipline in the valley', waterpark: 'The lazy river and the big slides',
    airsport: 'Views of the whole valley from 10,000 feet', horse: 'Sunset trail rides', farm: 'Cherry picking and the petting zoo',
    market: 'Fresh fruit, baking and live music', outdoorgen: 'Friendly, local and fun for the whole family',
  });
  Object.assign(fr.indoor.knownExKinds, {
    camp: 'Les emplacements au bord du lac et la plage de sable', waterrent: 'Les sorties au coucher du soleil sur l’eau calme', skihill: 'Le ski de soirée et les files d’attente courtes',
    nature: 'Le sentier sur trottoir de bois et les serpents à sonnette', adventurepark: 'La plus longue tyrolienne de la vallée', waterpark: 'La rivière tranquille et les grandes glissades',
    airsport: 'La vue sur toute la vallée à 10 000 pieds', horse: 'Les randonnées au coucher du soleil', farm: 'La cueillette de cerises et la mini-ferme',
    market: 'Les fruits frais, les pâtisseries et la musique', outdoorgen: 'Accueillant, local et amusant pour toute la famille',
  });
})();
(function indoorKindWords() {
  const IK = require('./indoor-kinds');
  const noPeriod = (x) => String(x).replace(/\.$/, '');
  for (const [lang, T] of [['en', en.indoor], ['fr', fr.indoor]]) {
    const fr2 = lang === 'fr';
    T.kindText = {}; T.quick.groups_kinds = {};
    // Codes, not words: [Good to know chip group, story example group, quiet kind, daytime kind] (an array, so the French
    // check skips it). Daytime (indoor test 5): no "Open after midnight?" row.
    T.kindGroups = {};
    for (const k of IK.INDOOR_KIND_TEXT_KINDS.concat(IK.SPORT_KIND_TEXT_KINDS, IK.SPORT.OUTDOOR_KIND_ORDER)) {
      const w = IK.indoorKindText([k], lang), line = noPeriod(w.price.page);
      T.kindText[k] = {
        tpriceLabel: w.price.label, tpricePh: w.price.ph, tpriceLead: w.price.lead,
        // Indoor test 18: THE PRICE RULE (indoor-kinds.js, top). The preview fills {line}: tpriceCard with her price, or
        // tpriceCardLow when her own typed prices list a lower one (C.indoorLow): "From $70" for a spa, "From $8 (adult
        // admission $12)" for a museum. owner-setup-client.js indoorShowLine.
        tpriceLeadPick: fr2 ? 'Votre page indiquera « {line} ».' : 'Your page will say “{line}”.',
        // When one of Your prices is lower than the box's, the line comes from it: the lead says so.
        tpriceLeadPickLow: fr2 ? 'Votre page indiquera « {line} » : votre prix le plus bas, tiré de Vos tarifs.' : 'Your page will say “{line}”: your lowest price, from Your prices.',
        tpriceCard: line,
        tpriceCardLow: IK.indoorPriceShow([k], lang, 1000000, { low: 1, money: (n, f) => (n === 1 ? '{x}' : '{main}') }).line,
        tpriceRangeLead: fr2 ? 'Nous indiquerons « {line} », votre prix le plus bas.' : 'We’ll show “{line}”, your lowest price.',
        menuLead: w.prices.lead, menuTypeSub: w.prices.typeSub, pricesNoun: w.prices.noun, pricesPage: w.prices.page,
        // Codex outdoor round 10: a free market's optional tile is its vendors, not "rentals or tours".
        ...(k === 'market' ? { menuFreeSub: fr2 ? 'Vos marchands, ou un lien vers leur liste? Facultatif' : 'Your vendors, or a link to your vendor list? Optional' } : {}),
        webLeadTickets: fr2 ? `Nous avons inscrit votre ${w.prices.noun}. Si vos prix sont sur une autre page, changez-la.` : `We filled in your ${w.prices.noun}. If your prices are on another page, change it.`,
        groupsLead: w.groups.lead, groupsEx: w.groups.ex, quick: { groups: w.groups.chips },
        // Indoor test 16: the Groups size question when everyone books ahead (owner-setup-client.js, Booking: Please book ahead).
        groupsQAhead: (() => { const u = IK.BOOK_AHEAD_UNIT[k]; if (fr2) return u ? `Grands groupes : à partir de combien doivent-ils appeler ou réserver plus d’${['cours', 'rendez-vous'].includes(u[1]) ? 'un' : 'une'} ${u[1]}?` : 'Grands groupes : à partir de combien doivent-ils appeler à l’avance?'; return u ? `Big groups: from what size should they call or book more than one ${u[0]}?` : 'Big groups: from what size should they call ahead?'; })(),
        noSetHoursHint: w.boxOffice ? T.noSetHoursHint : '',
        // Indoor test 6 (2026-11-19; Priya stretched her pottery studio's hours to 9 PM for her evening classes): one line
        // on a classes place's hours screens.
        // Indoor test 9 (2026-11-19; Melissa: "Your other prices (kids, seniors…)" under a price that is already per child):
        // a kids' place lists its other prices in its own words, and its Groups screen leads with the party chips, the size
        // row after them, optional, for school or daycare groups.
        ...(k === 'kids' ? fr2 ? { tpriceMore: 'Vos autres prix (tout-petits, bébés, adultes, cartes de 10 entrées, fêtes) vont dans « Vos tarifs », le premier des détails facultatifs.', groupsQ: 'Fêtes d’anniversaire et groupes', groupsSizeQ: 'Groupes scolaires ou de garderie : à partir de combien? (facultatif)' }
          : { tpriceMore: 'Your other prices (toddlers, babies, adults, 10-visit passes, parties) go in “Your prices”, the first of the extra details.', groupsQ: 'Birthday parties and groups', groupsSizeQ: 'School or daycare groups: from what size? (optional)' } : {}),
        // Sport test 1 (2026-11-20): a sport kind's own words for the three booking choices ("Walk-ons when there's room; book
        // tee times for busy times" on a golf course).
        ...(IK.SPORT.BOOK_WORDS[k] && IK.SPORT.BOOK_WORDS[k].chips ? { ibooks: Object.fromEntries(Object.entries(IK.SPORT.BOOK_WORDS[k].chips).map(([b, w]) => [b, w[fr2 ? 1 : 0]])) } : {}),
        // Sport test 6 (2026-11-20; Priya: "public skate times change every week… what do i put for hours"): one line on a rink's,
        // a pool's or a sports centre's hours screens (SPORT_TIMES_HINTS).
        classNightsHint: SPORT_TIMES_HINTS[k] ? SPORT_TIMES_HINTS[k][fr2 ? 1 : 0]
          : k === 'classes' ? (fr2 ? 'Des cours le soir en dehors de ces heures? Gardez ici vos heures d’atelier libre, et ajoutez les soirs de cours dans Bon à savoir.' : 'Evening classes outside these hours? Keep your open studio hours here, and add class nights in Good to know.') : '',
      };
      // Sport test 2 (2026-11-20): the kind's own words where the sport screens had a golf course's (sport-kinds.js).
      const sw = (IK.SPORT.KIND_SETUP_WORDS || {})[k];
      if (sw) for (const [key, pair] of Object.entries(sw)) T.kindText[k][key] = pair[fr2 ? 1 : 0];
      T.quick.groups_kinds[k] = w.groups.chips;
      // Indoor test 13: [4] what its link is ('shows' for cinemas and theatres, 'classes' for class kinds, '' the rest).
      T.kindGroups[k] = [w.gtk, w.ex, w.quiet ? 1 : 0, w.day ? 1 : 0, w.ticketed ? 'shows' : w.classKind ? 'classes' : ''];
    }
  }
})();
// The sport strings: the indoor ones (with the kind tables above) and these words over them.
function sportStrings(base, o) {
  const x = JSON.parse(JSON.stringify(base));
  for (const [k, v] of Object.entries(o)) x[k] = v && typeof v === 'object' && !Array.isArray(v) && x[k] && typeof x[k] === 'object' && !Array.isArray(x[k]) ? { ...x[k], ...v } : v;
  // A sport listing with no kind yet reads in the "Something else" words.
  if (x.kindText && x.kindText.sportother) x.kindText.other = x.kindText.sportother;
  return x;
}
en.sport = sportStrings(en.indoor, {
  tpriceMore: 'Your other prices (kids, passes, lessons, rentals) go in “Your prices”, the first of the extra details.',
  // No Per room or group choice under the price box (Dayton: few screens, no extra choices): a golf fee is per person, a
  // simulator's hour per bay is in its kind's words.
  iperChips: null, iperNeed: '', iperRead: '',
  labels: { groups: 'Groups and events' },
  photosLead: 'Your place, and people playing. Three photos is perfect.',
  allYearClosedSub: 'Like open April to October, or December to March. You pick the dates.',
  allYearShutHint: 'Closed a week or two each year, like for maintenance? Add it under Closures and holidays.',
  seaClosuresHint: 'Closed over Christmas, or for a tournament week? Add it under Closures in More about your place.',
  noDogsSub: 'Not allowed', noDogsSubInside: 'Not allowed',
  noSetHours: 'We don’t have set hours (lessons or bookings only)', noSetHoursNow: 'No set hours: lessons or bookings only ✓',
  bookLinkLabel: 'Booking link', bookLinkEx: 'your booking page', tbookQ: 'Your booking link (optional)',
  storyEx: 'A local, family-run place since 2010. Friendly staff and something for every age.', knownEx: 'Friendly, local and fun for the whole family',
  bringEx: 'Arrive 15 minutes early. Free parking on site.',
  groupsQ: 'Groups and events: from what size should they book ahead?', groupsLead: 'Tap a size, then add tournaments, parties, school groups or leagues in your own words.', groupsEx: 'Birthday parties on weekends. School groups welcome',
  menuLead: 'Every pass, lesson or rental and what it costs. A photo of your price list or a link to your prices page is perfect. It’s optional.',
  menuFreeSub: 'Anything that costs extra, like lessons or rentals? Optional',
  menuLeadFree: 'It’s free, so you can skip this. Anything that costs extra, like lessons or rentals? A photo of the price list or a link is perfect.',
  menuTypeSub: 'Each pass, lesson or rental and its price, one line at a time',
  // Seasons matter here: the Hours screen's line under "We're closed part of the year" names the kind's usual season.
  seasonHintSummer: 'Most places like yours close for winter. Tap “We’re closed part of the year” and pick your first and last day.',
  seasonHintWinter: 'Most places like yours are open in winter only. Tap “We’re closed part of the year” and pick your first and last day.',
});
fr.sport = sportStrings(fr.indoor, {
  tpriceMore: 'Vos autres prix (enfants, cartes, cours, locations) vont dans « Vos tarifs », le premier des détails facultatifs.',
  // No Per room or group choice under the price box (Dayton: few screens, no extra choices): a golf fee is per person, a
  // simulator's hour per bay is in its kind's words.
  iperChips: null, iperNeed: '', iperRead: '',
  labels: { groups: 'Groupes et événements' },
  photosLead: 'Votre endroit, et des gens qui jouent. Trois photos, c’est parfait.',
  allYearClosedSub: 'Par exemple ouvert d’avril à octobre, ou de décembre à mars. Vous choisissez les dates.',
  allYearShutHint: 'Fermé une semaine ou deux chaque année, comme pour l’entretien? Ajoutez-le dans Fermetures et jours fériés.',
  seaClosuresHint: 'Fermé pendant les Fêtes, ou pour une semaine de tournoi? Ajoutez-le sous Fermetures dans Plus sur votre endroit.',
  noDogsSub: 'Pas admis', noDogsSubInside: 'Pas admis',
  noSetHours: 'Nous n’avons pas d’heures fixes (cours ou réservations seulement)', noSetHoursNow: 'Pas d’heures fixes : cours ou réservations seulement ✓',
  bookLinkLabel: 'Lien de réservation', bookLinkEx: 'votre page de réservation', tbookQ: 'Votre lien de réservation (facultatif)',
  storyEx: 'Un endroit local et familial depuis 2010. Une équipe accueillante et quelque chose pour tous les âges.', knownEx: 'Accueillant, local et amusant pour toute la famille',
  bringEx: 'Arrivez 15 minutes d’avance. Stationnement gratuit sur place.',
  groupsQ: 'Groupes et événements : à partir de combien de personnes doivent-ils réserver?', groupsLead: 'Touchez une taille, puis ajoutez les tournois, les fêtes, les groupes scolaires ou les ligues dans vos mots.', groupsEx: 'Fêtes d’anniversaire la fin de semaine. Groupes scolaires bienvenus',
  menuLead: 'Chaque carte, cours ou location et son prix. Une photo de votre liste de prix ou un lien vers votre page de prix, c’est parfait. C’est facultatif.',
  menuFreeSub: 'Quelque chose de payant, comme des cours ou des locations? Facultatif',
  menuLeadFree: 'C’est gratuit, vous pouvez donc passer cette étape. Quelque chose de payant, comme des cours ou des locations? Une photo de la liste de prix ou un lien, c’est parfait.',
  menuTypeSub: 'Chaque carte, cours ou location et son prix, une ligne à la fois',
  seasonHintSummer: 'La plupart des endroits comme le vôtre ferment l’hiver. Touchez « Nous fermons une partie de l’année » et choisissez votre premier et votre dernier jour.',
  seasonHintWinter: 'La plupart des endroits comme le vôtre sont ouverts l’hiver seulement. Touchez « Nous fermons une partie de l’année » et choisissez votre premier et votre dernier jour.',
});
// Sport test 11 (2026-11-21; Geneviève's winter simulator hours, Jan 5 – Mar 31, saved with a ✓ outside her Apr 3 – Oct 31
// season and showed nowhere): a stretch of other hours outside the open season is asked about, never saved with a ✓.
// Every kind. Off-season hours for a second kind (a winter simulator) go in Good to know: no new field.
Object.assign(en, {
  seaOutside: 'Your season is {a} – {b}, so on {c} – {d} your page says “Closed for the season” and these hours would show nowhere. Open {c} – {d} too?',
  seaOutsideYes: 'Yes, we’re open {a} – {b}',
  seaOutsideYesExact: 'Yes: {place} will show open {a} – {b}, {hours}', seaPlace: 'your place', seaPlaceGolf: 'your course',
  seaOutsideApart: 'Your season is {a} – {b}, so on {c} – {d} your page says “Closed for the season” and these hours would show nowhere. Only part of the place is open then (like the pro shop)? Skip these hours and say it in Good to know.',
  seaOutsideNo: 'No, skip these hours',
  seaOutsideNoSub: 'Only something else runs then, like an indoor simulator? Say it in Good to know',
  seaOutsideSkipped: 'Those other hours weren’t saved: outside your season your page says closed. Something else runs then (like a winter simulator)? Say when in Good to know, like “Indoor simulator Jan–Mar, Mon–Sat 9 AM – 9 PM”.',
  seaOutsideLine: '{span}: {hours}. Outside your season ({a} – {b}), so these don’t show on your page.',
  // Sport test 14 (2026-11-21; Marisol, season Mar 15 – Oct 31, Mar–Apr hours): only the days outside the season are named,
  // and the main button keeps the days inside it.
  seaOutsidePart: 'Your season is {a} – {b}, so on {out} your page says “Closed for the season”. These hours show {e} – {f}.',
  seaOutsidePartAsk: 'Your season is {a} – {b}, so on {out} your page says “Closed for the season”. These hours show {e} – {f}. Open {out} too?',
  seaOutsideKeep: 'Keep {e} – {f} (in your season)',
  // Sport test 14: the seasonal-hours path in plain words (sport and golf).
  seaPartQ: 'Different hours for part of your season? Pick the months, like spring and fall',
  openPartSeason: 'Save, and add different hours for part of your season', openPartSeasonSub: 'Pick the months, like spring and fall',
  seaMoreSport: 'Different hours for part of your season, like spring and fall?',
  seaMoreClosedFirst: 'Closed part of the year too? Tap “We’re closed part of the year” first: you add these hours right after.',
  monthsInRowSea: 'Please pick months in a row, like March to April. Different hours in another part of the season too, like October? Save these, then tap “A second stretch with different hours too?”.',
});
Object.assign(fr, {
  seaOutside: 'Votre saison va du {a} au {b} : du {c} au {d}, votre page dit « Fermé pour la saison » et ces heures ne paraîtraient nulle part. Ouvert aussi du {c} au {d}?',
  seaOutsideYes: 'Oui, nous sommes ouverts du {a} au {b}',
  seaOutsideYesExact: 'Oui : {place} paraîtra ouvert du {a} au {b}, {hours}', seaPlace: 'votre endroit', seaPlaceGolf: 'votre parcours',
  seaOutsideApart: 'Votre saison va du {a} au {b} : du {c} au {d}, votre page dit « Fermé pour la saison » et ces heures ne paraîtraient nulle part. Seule une partie de l’endroit est ouverte (comme la boutique du pro)? Passez ces heures et dites-le dans Bon à savoir.',
  seaOutsideNo: 'Non, passer ces heures',
  seaOutsideNoSub: 'Seulement autre chose est ouvert, comme un simulateur intérieur? Dites-le dans Bon à savoir',
  seaOutsideSkipped: 'Ces autres heures n’ont pas été enregistrées : hors saison, votre page dit fermé. Autre chose est ouvert à ce moment-là (comme un simulateur l’hiver)? Dites quand dans Bon à savoir, comme « Simulateur intérieur de janvier à mars, du lundi au samedi de 9 h à 21 h ».',
  seaOutsideLine: '{span} : {hours}. En dehors de votre saison (du {a} au {b}), ces heures ne paraissent pas sur votre page.',
  seaOutsidePart: 'Votre saison va du {a} au {b} : {out}, votre page dit « Fermé pour la saison ». Ces heures paraissent du {e} au {f}.',
  seaOutsidePartAsk: 'Votre saison va du {a} au {b} : {out}, votre page dit « Fermé pour la saison ». Ces heures paraissent du {e} au {f}. Ouvert aussi {out}?',
  seaOutsideKeep: 'Garder du {e} au {f} (dans votre saison)',
  seaPartQ: 'D’autres heures pour une partie de votre saison? Choisissez les mois, comme le printemps et l’automne',
  openPartSeason: 'Enregistrer et ajouter d’autres heures pour une partie de la saison', openPartSeasonSub: 'Choisissez les mois, comme le printemps et l’automne',
  seaMoreSport: 'D’autres heures pour une partie de votre saison, comme le printemps et l’automne?',
  seaMoreClosedFirst: 'Fermé aussi une partie de l’année? Touchez d’abord « Nous fermons une partie de l’année » : vous ajoutez ces heures juste après.',
  monthsInRowSea: 'Choisissez des mois qui se suivent, comme de mars à avril. D’autres heures pour une autre partie de la saison, comme octobre? Enregistrez celles-ci, puis touchez « Une deuxième période aux heures différentes aussi? ».',
});

// Sport test 16 (2026-11-21; one tap on the dark "Yes, all year" wiped the Pinnacle's Apr–Oct season on a revisit): with a
// season and no other hours stored, "No change, keep …" comes first, and "Yes, all year" asks before it removes the season.
Object.assign(en, {
  yearKeepSea: 'No change, keep {a} – {b}',
  yearSeaDropQ: 'Open all year?', yearSeaDropLead: 'Your page now says open {a} to {b} and closed the rest of the year. “Yes, open all year” removes that season: your page will say open in every month.',
  yearSeaDropKeep: 'No, keep {a} – {b}', yearSeaDropYes: 'Yes, open all year', yearSeaDropYesSub: 'Your page shows open every month',
});
Object.assign(fr, {
  yearKeepSea: 'Aucun changement, garder du {a} au {b}',
  yearSeaDropQ: 'Ouvert toute l’année?', yearSeaDropLead: 'Votre page dit maintenant ouvert du {a} au {b} et fermé le reste de l’année. Avec « Oui, ouvert toute l’année », cette saison est retirée : votre page dira ouvert tous les mois.',
  yearSeaDropKeep: 'Non, garder du {a} au {b}', yearSeaDropYes: 'Oui, ouvert toute l’année', yearSeaDropYesSub: 'Votre page dit ouvert tous les mois',
});

// Sport test 16 (2026-11-21): a happy hour set only for the months the place is closed for the season never shows.
Object.assign(en, {
  happyClosedSea: 'Heads up: your page says closed for the season outside {a} to {b}, and a happy hour never shows while you’re closed. This one runs only in those closed months, so visitors won’t see it.',
  happyClosedSeaPart: 'A part that stays open, like your grill? Put its times and deal in the “Part of the place with its own times?” line on your hours instead, like “Grill: Wed–Fri 5–8 PM, November–March; half-price apps Wed 5–6”.',
  // Sport fix round 16 (sport test 17: Marlene never saw the heads-up, and her list said "on your page ✓"): one question on
  // Save, and the list says it can't show.
  happyClosedAskQ: 'Visitors won’t see this while you’re closed. Save anyway?', happyClosedYes: 'Save anyway', happyClosedNo: 'Change months',
  stHappyClosed: 'saved, not shown while you’re closed',
  tpriceDoubled: 'That looks like two prices run together. Did you mean {x}? Type it once.',
  // Dayton (2026-11-21): a happy hour at a part of the place from her "Part of the place with its own times?" line.
  happyAtQ: 'Is this happy hour at {part}?', happyAtQMany: 'Is this happy hour at one of these?', happyAtYes: 'Yes, at {part}', happyAtNo: 'No',
  happyAtShows: 'This happy hour shows at {part}: on the days your “Part of the place with its own times?” line gives it, at these times, even while you’re closed for the season.',
  happyAtUndo: 'It isn’t at {part}', stHappyAt: 'on your page at {part}, on its days',
  // Dayton (2026-11-21): one line naming a sister listing (another listing at her address or under her name).
  sisterOne: '{a} has its own page and its own setup link. Need it?', sisterTwo: '{a} and {b} each have their own page and their own setup link. Need one?',
  sisterMsgUs: 'Message us', sisterMsg: 'Please send me the setup link for {a}.',
});
Object.assign(fr, {
  happyClosedSea: 'Attention : votre page dit fermé pour la saison en dehors du {a} au {b}, et un 5 à 7 ne paraît jamais pendant que vous êtes fermé. Celui-ci a lieu seulement pendant ces mois fermés : les visiteurs ne le verront pas.',
  happyClosedSeaPart: 'Une partie reste ouverte, comme votre grill? Mettez plutôt ses heures et son offre dans la ligne « Une partie de l’endroit a ses propres heures? » de vos heures, comme « Grill : mer.–ven. 17 h–20 h, de novembre à mars; entrées à moitié prix le mer. 17 h–18 h ».',
  happyClosedAskQ: 'Les visiteurs ne le verront pas pendant que vous êtes fermé. Enregistrer quand même?', happyClosedYes: 'Enregistrer quand même', happyClosedNo: 'Changer les mois',
  stHappyClosed: 'enregistré, caché pendant que vous êtes fermé',
  tpriceDoubled: 'On dirait deux prix collés. Vouliez-vous dire {x}? Tapez-le une seule fois.',
  happyAtQ: 'Ce 5 à 7 a-t-il lieu à {part}?', happyAtQMany: 'Ce 5 à 7 a-t-il lieu à l’un de ces endroits?', happyAtYes: 'Oui, à {part}', happyAtNo: 'Non',
  happyAtShows: 'Ce 5 à 7 paraît à {part} : les jours que donne votre ligne « Une partie de l’endroit a ses propres heures? », à ces heures, même pendant que vous êtes fermé pour la saison.',
  happyAtUndo: 'Il n’a pas lieu à {part}', stHappyAt: 'sur votre page à {part}, les jours où c’est ouvert',
  sisterOne: '{a} a sa propre page et son propre lien de configuration. Vous en avez besoin?', sisterTwo: '{a} et {b} ont chacun leur propre page et leur propre lien de configuration. Vous en avez besoin?',
  sisterMsgUs: 'Écrivez-nous', sisterMsg: 'Pouvez-vous m’envoyer le lien de configuration de {a}?',
});

// Tour pre-launch (2026-11-22): the Price step asks how the operator charges first (per person, private groups only, free,
// by donation), so nobody has to type "free" in a dollar box; every price box and review line says CAD and the unit
// (per person / for the whole group / per hour). A by-donation tour says "By donation" (it said "Free").
Object.assign(en.tour, {
  tpriceQ: 'What does it cost?',
  tmodeQ: 'How do you charge?', tmodes: { person: 'Per person', private: 'Private groups only', free: 'Free', donation: 'By donation' },
  tpriceLabel: 'Lowest adult price, per person (CAD $)', tprivLabel: 'Private tours from, for the whole group (CAD $)', tprivLabelLessons: 'Private lessons from, for the whole group (CAD $)',
  tprivLabelHour: 'Private tours from, per hour (CAD $)', tprivLabelLessonsHour: 'Private lessons from, per hour (CAD $)',
  tpriceLead: 'Your lowest paid price for one adult, in Canadian dollars. It shows on your card as “From $X a person”.',
  tpriceLeadPriv: 'One price for the whole group, in Canadian dollars, like a charter or a day rate. It shows on your card as “From $X / group”.',
  tpriceLeadPrivPick: 'Your card will say “From {x} / group”, and your page “Private tours from {x} for the group”.',
  tpriceLeadPrivHour: 'Your page will say “Private tours from {x}/hour”.',
  tpriceLeadFree: 'Your card and your page will say “Free”.',
  tpriceLeadDonation: 'Your card will say “By donation”, and your page “By donation (pay what you want)”.',
  tpriceSavedDonation: 'Your page and your card say “By donation” now.', tdonationCard: 'By donation',
  tpriceSavedPriv: 'Your private price is on your page and your card now: {x} for the group.', tpriceSavedPrivHour: 'Your private price is on your page now: {x} per hour.',
  tprivQOnly: 'Your private group price', tprivNeedOnly: 'Please type the price for the whole group in dollars, like 450.',
  tprivQFree: 'Private tours too? (optional)',
  tpriceFreeTip: 'Free or by donation? Tap Free or By donation above.', tpriceFreeHint: 'Your page says by donation. Tap By donation above if that’s right.',
  tpriceNeed: 'Just the number, like 189. Free, by donation or private groups only? Tap it above.',
  tpriceCardPerson: 'From {x} a person', tpriceCardGroup: 'From {x} / group', tfreeWords: { free: 'Free', donation: 'By donation' },
});
Object.assign(fr.tour, {
  tpriceQ: 'Combien ça coûte?',
  tmodeQ: 'Comment facturez-vous?', tmodes: { person: 'Par personne', private: 'Groupes privés seulement', free: 'Gratuit', donation: 'Contribution volontaire' },
  tpriceLabel: 'Prix adulte le plus bas, par personne ($ CA)', tprivLabel: 'Sorties privées à partir de, pour tout le groupe ($ CA)', tprivLabelLessons: 'Cours privés à partir de, pour tout le groupe ($ CA)',
  tprivLabelHour: 'Sorties privées à partir de, à l’heure ($ CA)', tprivLabelLessonsHour: 'Cours privés à partir de, à l’heure ($ CA)',
  tpriceLead: 'Votre prix payant le plus bas pour un adulte, en dollars canadiens. Il paraît sur votre fiche : « À partir de X $ par personne ».',
  tpriceLeadPriv: 'Un seul prix pour tout le groupe, en dollars canadiens, comme un nolisement ou un tarif à la journée. Il paraît sur votre fiche : « À partir de X $ / groupe ».',
  tpriceLeadPrivPick: 'Votre fiche indiquera « À partir de {x} / groupe », et votre page « Sorties privées à partir de {x} pour le groupe ».',
  tpriceLeadPrivHour: 'Votre page indiquera « Sorties privées à partir de {x} l’heure ».',
  tpriceLeadFree: 'Votre fiche et votre page indiqueront « Gratuit ».',
  tpriceLeadDonation: 'Votre fiche indiquera « Contribution volontaire », et votre page « Contribution volontaire (payez ce que vous voulez) ».',
  tpriceSavedDonation: 'Votre page et votre fiche indiquent « Contribution volontaire » maintenant.', tdonationCard: 'Contribution volontaire',
  tpriceSavedPriv: 'Votre prix privé est sur votre page et votre fiche maintenant : {x} pour le groupe.', tpriceSavedPrivHour: 'Votre prix privé est sur votre page maintenant : {x} l’heure.',
  tprivQOnly: 'Votre prix pour un groupe privé', tprivNeedOnly: 'Écrivez le prix pour tout le groupe en dollars, par exemple 450.',
  tprivQFree: 'Des sorties privées aussi? (facultatif)',
  tpriceFreeTip: 'Gratuit ou contribution volontaire? Touchez Gratuit ou Contribution volontaire ci-dessus.', tpriceFreeHint: 'Votre page parle d’une contribution volontaire. Touchez Contribution volontaire ci-dessus si c’est exact.',
  tpriceNeed: 'Seulement le chiffre, par exemple 189. Gratuit, contribution volontaire ou groupes privés seulement? Touchez-le ci-dessus.',
  tpriceCardPerson: 'À partir de {x} par personne', tpriceCardGroup: 'À partir de {x} / groupe', tfreeWords: { free: 'Gratuit', donation: 'Contribution volontaire' },
});

(function frSpaces(o) {
  for (const k of Object.keys(o)) {
    if (typeof o[k] === 'string') o[k] = frSpacing(o[k]);
    else if (Array.isArray(o[k])) o[k] = o[k].map((x) => (typeof x === 'string' ? frSpacing(x) : x));
    else if (o[k] && typeof o[k] === 'object') frSpaces(o[k]);
  }
})(fr);

// Outdoor businesses (2026-11-23): the sport words, with these over them (campgrounds, rentals, farms and parks, not
// lessons and leagues). The kind tables (outdoor-kinds.js) give each kind its own price, booking and photo words.
en.outdoor = sportStrings(en.sport, {
  tpriceMore: 'Your other prices (kids, passes, rentals, weekly rates) go in “Your prices”, the first of the extra details.',
  photosLead: 'Your place, the view, and people having fun. Three photos is perfect.',
  seaClosuresHint: 'Closed for a long weekend or a special event? Add it under Closures in More about your place.',
  noSetHours: 'We don’t have set hours (by booking only)', noSetHoursNow: 'No set hours: by booking only ✓',
  storyEx: 'A family-run place on the lake since 1985, with something for every age.', knownEx: 'The view, and friendly local staff',
  bringEx: 'Bring sunscreen and water. Free parking on site.',
  groupsLead: 'Tap a size, then add parties, school groups or private bookings in your own words.',
  menuLead: 'Every pass, rental, site or ticket and what it costs. A photo of your price list or a link to your prices page is perfect. It’s optional.',
  menuFreeSub: 'Anything that costs extra, like rentals or tours? Optional',
  // Codex outdoor round 12: one line under the booking choices (no new question).
  ibookSpaceHint: 'Walk-ups only if there’s space? Tap the “No” choice and say so in Good to know.',
  menuLeadFree: 'Entry is free. Anything people pay for once they’re in, like what they pick, rentals or rides? Type it in, or a photo of the price list or a link is perfect. Nothing to charge for? Skip this.',
  menuTypeSub: 'Each pass, rental, site or ticket and its price, one line at a time',
  // A campground's or a ski hill's guests stay the day or the night: the longest answer says so.
  tlengthQ: 'How long do most visits last?', tlengths: { '1h': 'Up to 1 hour', '1-2h': '1 to 2 hours', '2-3h': '2 to 3 hours', half: 'Half a day or more, or overnight' },
  tlengthNeed: 'Please tap how long most visits last.',
  // Outdoor fresh test (2026-11-23): on a campground, nature centre, farm or market the suggested age is saved with the screen.
  ageSuggestSaves: 'Suggested: {age}. It’s saved with this screen; tap another age if it’s different.',
  noSetHoursHint: '',
  quick: { good_to_know: en.indoor.quick.good_to_know_kinds.outdoorgen.slice(), groups: ['Birthday parties', 'School groups welcome', 'Private bookings on request'] },
});
fr.outdoor = sportStrings(fr.sport, {
  tpriceMore: 'Vos autres prix (enfants, laissez-passer, location, tarifs à la semaine) vont dans « Vos tarifs », le premier des détails facultatifs.',
  photosLead: 'Votre endroit, la vue, et des gens qui s’amusent. Trois photos, c’est parfait.',
  seaClosuresHint: 'Fermé pour une longue fin de semaine ou un événement spécial? Ajoutez-le dans Fermetures, sous Plus sur votre endroit.',
  noSetHours: 'Nous n’avons pas d’heures fixes (sur réservation seulement)', noSetHoursNow: 'Pas d’heures fixes : sur réservation seulement ✓',
  storyEx: 'Un endroit familial au bord du lac depuis 1985, avec quelque chose pour tous les âges.', knownEx: 'La vue, et une équipe locale accueillante',
  bringEx: 'Apportez de la crème solaire et de l’eau. Stationnement gratuit sur place.',
  groupsLead: 'Touchez une taille, puis ajoutez les fêtes, les groupes scolaires ou les réservations privées dans vos mots.',
  menuLead: 'Chaque laissez-passer, location, emplacement ou billet et son prix. Une photo de votre liste de prix ou un lien vers votre page de prix, c’est parfait. C’est facultatif.',
  menuFreeSub: 'Quelque chose coûte en plus, comme la location ou les visites? Facultatif',
  ibookSpaceHint: 'Sans réservation seulement s’il reste de la place? Touchez le choix « Non » et dites-le dans Bon à savoir.',
  menuLeadFree: 'L’entrée est gratuite. Quelque chose de payant sur place, comme la cueillette, la location ou les tours? Tapez-le, ou une photo de la liste de prix ou un lien, c’est parfait. Rien de payant? Passez cette étape.',
  menuTypeSub: 'Chaque laissez-passer, location, emplacement ou billet et son prix, une ligne à la fois',
  tlengthQ: 'Combien de temps dure la plupart des visites?', tlengths: { '1h': 'Jusqu’à 1 heure', '1-2h': '1 à 2 heures', '2-3h': '2 à 3 heures', half: 'Une demi-journée ou plus, ou une nuit' },
  tlengthNeed: 'Touchez combien de temps dure la plupart des visites.',
  ageSuggestSaves: 'Suggéré : {age}. Il est enregistré avec cet écran; touchez un autre âge si ce n’est pas le bon.',
  noSetHoursHint: '',
  quick: { good_to_know: fr.indoor.quick.good_to_know_kinds.outdoorgen.slice(), groups: ['Fêtes d’anniversaire', 'Groupes scolaires bienvenus', 'Réservations privées sur demande'] },
});
// Outdoor retest (2026-11-23; Codex): an outdoor page's section is “Plan your visit” (only indoor pages have a “Your visit” tab).
(function outdoorVisitWord() {
  const walk = (o) => { for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string') o[k] = v.replace(/“Your visit”/g, '“Plan your visit”').replace(/« Votre visite »/g, '« Planifiez votre visite »'); else if (Array.isArray(v)) o[k] = v.map((x) => (typeof x === 'string' ? x.replace(/“Your visit”/g, '“Plan your visit”').replace(/« Votre visite »/g, '« Planifiez votre visite »') : x)); else if (v && typeof v === 'object') walk(v); } };
  walk(en.outdoor); walk(fr.outdoor);
})();
// An outdoor listing with no kind yet reads in the "Something else outdoors" words.
for (const T of [en.outdoor, fr.outdoor]) if (T.kindText && T.kindText.outdoorother) T.kindText.other = T.kindText.outdoorother;
(function frSpacesOutdoor(o) {
  for (const k of Object.keys(o)) {
    if (typeof o[k] === 'string') o[k] = frSpacing(o[k]);
    else if (Array.isArray(o[k])) o[k] = o[k].map((x) => (typeof x === 'string' ? frSpacing(x) : x));
    else if (o[k] && typeof o[k] === 'object') frSpacesOutdoor(o[k]);
  }
})(fr.outdoor);
// Places to stay (2026-11-29, the stay portal): the base words with the stay words and its five screens on top.
en.stay = {
  hiLead: 'Let’s get your page ready, one question at a time. About 5 to 10 minutes, mostly taps. You can stop any time and carry on later.',
  labels: { stay: 'Your place and how many it sleeps', staytimes: 'Check-in and check-out', stayguests: 'Guests and extras', stayrate: 'Typical price', stayyear: 'Open all year?', story: 'Your story', photos: 'Photos' },
  photosLead: 'A room, the outside, the view. Three photos is perfect.',
  storyLead: 'A few sentences in your own words: what staying with you is like.',
  storyEx: 'A family-run motel across from the beach. Ground-floor rooms welcome dogs ($20 a night), and the pool is open June to September.',
  monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  stayGuess: 'We filled these in from what we found online. Change anything that’s wrong, then save.',
  staySave: 'Save', timeLine: 'About 5 to 10 minutes. You can stop any time and carry on later.',
  stayRateGuess: 'We ticked one from what we found online. Tap the one that’s right.',
  stayKindQ: 'What kind of place is it?', stayKindNeed: 'Please tap what kind of place it is.',
  staySleepsQ: 'How many people can your biggest room sleep?', staySleepsHint: 'Your biggest room, suite, cabin or site. Families and groups look for this.',
  stayTimesQ: 'When can guests check in and out?', stayInLabel: 'Check-in from', stayOutLabel: 'Check-out by',
  stayMinQ: 'Shortest stay you take (optional)', stayMin1: '1 night', stayMin2: '2 nights', stayMin3: '3 nights', stayMin7: 'A week',
  stayGuestsQ: 'Guests and extras', stayGuestsLead: 'Tap what’s true for you. Leave any line you’re not sure about.', stayGuestsNeed: 'Please tap at least one answer, or skip this for now.',
  stayPetsQ: 'Pets', stayPetsYes: 'Welcome', stayPetsSome: 'In some rooms', stayNo: 'No', stayNone: 'None',
  stayKitchenQ: 'Kitchen or kitchenette', stayKitchenAll: 'In every unit', stayKitchenSome: 'In some',
  stayPoolQ: 'Pool', stayHotTubQ: 'Hot tub', stayParkingQ: 'Parking', stayParkFree: 'Free', stayParkPaid: 'Paid',
  stayAccessQ: 'A room that works for a wheelchair', stayFamilyQ: 'Who can stay', stayFamilies: 'Families welcome', stayAdults: 'Adults only',
  stayRateQ: 'About how much is one night?', stayRateLead: 'A summer weekend night in a standard room, before tax. Your page shows the $ signs only, never a price.',
  stayRate1: '$ · under $150', stayRate2: '$$ · $150 to $249', stayRate3: '$$$ · $250 to $399', stayRate4: '$$$$ · $400 and up',
  stayYearQ: 'Are you open all year?', stayYearLead: 'So nobody plans a stay in a month you’re closed.', stayYearAll: 'Yes, all year', stayYearPart: 'No, only some months', stayYearAllBack: 'Actually, we’re open all year',
  stayMonthsQ: 'Tap every month you take guests', stayMonthsNeed: 'Please tap the months you take guests.',
};
fr.stay = {
  hiLead: 'Préparons votre page, une question à la fois. Environ 5 à 10 minutes, surtout des touchers. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { stay: 'Votre endroit et sa capacité', staytimes: 'Arrivée et départ', stayguests: 'Clients et commodités', stayrate: 'Prix habituel', stayyear: 'Ouvert toute l’année?', story: 'Votre histoire', photos: 'Photos' },
  photosLead: 'Une chambre, l’extérieur, la vue. Trois photos, c’est parfait.',
  storyLead: 'Quelques phrases dans vos mots : à quoi ressemble un séjour chez vous.',
  storyEx: 'Un motel familial en face de la plage. Les chambres du rez-de-chaussée acceptent les chiens (20 $ la nuit), et la piscine est ouverte de juin à septembre.',
  monthsShort: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  stayGuess: 'Nous avons rempli ces réponses d’après ce que nous avons trouvé en ligne. Corrigez ce qui est faux, puis enregistrez.',
  staySave: 'Enregistrer', timeLine: 'Environ 5 à 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  stayRateGuess: 'Nous en avons coché une d’après ce que nous avons trouvé en ligne. Touchez la bonne.',
  stayKindQ: 'Quel genre d’endroit est-ce?', stayKindNeed: 'Touchez le genre d’endroit.',
  staySleepsQ: 'Combien de personnes peuvent dormir dans votre plus grande chambre?', staySleepsHint: 'Votre plus grande chambre, suite, votre plus grand chalet ou emplacement. Les familles et les groupes cherchent cela.',
  stayTimesQ: 'Quand les clients peuvent-ils arriver et partir?', stayInLabel: 'Arrivée à partir de', stayOutLabel: 'Départ au plus tard à',
  stayMinQ: 'Séjour le plus court accepté (facultatif)', stayMin1: '1 nuit', stayMin2: '2 nuits', stayMin3: '3 nuits', stayMin7: 'Une semaine',
  stayGuestsQ: 'Clients et commodités', stayGuestsLead: 'Touchez ce qui est vrai chez vous. Laissez les lignes dont vous n’êtes pas certain.', stayGuestsNeed: 'Touchez au moins une réponse, ou sautez cette étape pour l’instant.',
  stayPetsQ: 'Animaux', stayPetsYes: 'Acceptés', stayPetsSome: 'Dans certaines chambres', stayNo: 'Non', stayNone: 'Aucun', stayNoneF: 'Aucune',
  stayKitchenQ: 'Cuisine ou cuisinette', stayKitchenAll: 'Dans chaque unité', stayKitchenSome: 'Dans certaines',
  stayPoolQ: 'Piscine', stayHotTubQ: 'Bain à remous', stayParkingQ: 'Stationnement', stayParkFree: 'Gratuit', stayParkPaid: 'Payant',
  stayAccessQ: 'Une chambre adaptée à un fauteuil roulant', stayFamilyQ: 'Qui peut séjourner', stayFamilies: 'Familles bienvenues', stayAdults: 'Adultes seulement',
  stayRateQ: 'Environ combien coûte une nuit?', stayRateLead: 'Une nuit de fin de semaine en été dans une chambre standard, avant taxes. Votre page montre seulement les signes $, jamais un prix.',
  stayRate1: '$ · moins de 150 $', stayRate2: '$$ · de 150 $ à 249 $', stayRate3: '$$$ · de 250 $ à 399 $', stayRate4: '$$$$ · 400 $ et plus',
  stayYearQ: 'Êtes-vous ouvert toute l’année?', stayYearLead: 'Pour que personne ne prévoie un séjour pendant un mois où vous êtes fermé.', stayYearAll: 'Oui, toute l’année', stayYearPart: 'Non, certains mois seulement', stayYearAllBack: 'Finalement, nous sommes ouverts toute l’année',
  stayMonthsQ: 'Touchez chaque mois où vous recevez des clients', stayMonthsNeed: 'Touchez les mois où vous recevez des clients.',
};
// Shops & Outfitters (2026-11-29, the shop portal): the base words with the shop words and its one screen on top.
en.shop = {
  hiLead: 'Let’s get your page ready, one question at a time. About 5 to 10 minutes. You can stop any time and carry on later.',
  timeLine: 'About 5 to 10 minutes. You can stop any time and carry on later.',
  labels: { shop: 'What you sell', story: 'Your story', photos: 'Photos' },
  photosLead: 'Your storefront, your shelves, your best-sellers. Three photos is perfect.',
  storyLead: 'A few sentences in your own words: what people find in your shop.',
  storyEx: 'An independent outdoor store on Main Street. We rent paddleboards and snowshoes, and we know the local trails.',
  shopKindQ: 'What do you sell?', shopKindLead: 'Pick up to 3.', shopKindNeed: 'Please tap at least one.', shopKindMax: 'That’s 3 already. Tap one to take it off first.',
  shopRentQ: 'Do you rent gear?', shopRepairQ: 'Do you do repairs or tune-ups?', shopSave: 'Save',
};
fr.shop = {
  hiLead: 'Préparons votre page, une question à la fois. Environ 5 à 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  timeLine: 'Environ 5 à 10 minutes. Vous pouvez arrêter à tout moment et continuer plus tard.',
  labels: { shop: 'Ce que vous vendez', story: 'Votre histoire', photos: 'Photos' },
  photosLead: 'Votre façade, vos étalages, vos meilleurs vendeurs. Trois photos, c’est parfait.',
  storyLead: 'Quelques phrases dans vos mots : ce que l’on trouve dans votre boutique.',
  storyEx: 'Un magasin de plein air indépendant sur la rue Principale. Nous louons des planches à pagaie et des raquettes, et nous connaissons les sentiers du coin.',
  shopKindQ: 'Que vendez-vous?', shopKindLead: 'Choisissez-en jusqu’à 3.', shopKindNeed: 'Touchez-en au moins un.', shopKindMax: 'Vous en avez déjà 3. Touchez-en un pour le retirer d’abord.',
  shopRentQ: 'Louez-vous de l’équipement?', shopRepairQ: 'Faites-vous des réparations ou des mises au point?', shopSave: 'Enregistrer',
};
(function frSpacesShop(o) {
  for (const k of Object.keys(o)) {
    if (typeof o[k] === 'string') o[k] = frSpacing(o[k]);
    else if (o[k] && typeof o[k] === 'object') frSpacesShop(o[k]);
  }
})(fr.shop);
(function frSpacesStay(o) {
  for (const k of Object.keys(o)) {
    if (typeof o[k] === 'string') o[k] = frSpacing(o[k]);
    else if (Array.isArray(o[k])) o[k] = o[k].map((x) => (typeof x === 'string' ? frSpacing(x) : x));
    else if (o[k] && typeof o[k] === 'object') frSpacesStay(o[k]);
  }
})(fr.stay);
module.exports = { en, fr, frSpacing };
