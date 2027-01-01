import type { Locale } from '../../app/i18n/language-provider';

/** Page text for every site language. This text names no headset brand on purpose; the DevCore text (devcore.ts) does. */
const en = {
  title: 'OSolution DevDesk | Developer workspace in mixed reality',
  description: 'AI, code editor, terminal, files and Git in floating windows. A mixed reality workspace for developers, in development at SaaSolution.',
  nav: ['Page', 'Skip to details', 'Contact'],
  hero: ['Your workspace.', 'Beyond screens.', 'AI, code editor, terminal, files and Git in windows around you. Designed for standalone mixed reality headsets. In development.'],
  putOn: ['Put your', 'desk on'],
  places: ['On the plane', 'On the train', 'In the back seat', 'On the bus'],
  chapters: [
    ['Everything,', 'around you', 'Your tools open as floating windows, so your workspace is no longer the size of a monitor.', 'Home window with recent projects, battery, memory, storage and local AI status'],
    ['AI that runs', 'on the headset', 'Ask about your work with a language model on the device. With a local model, your conversations stay there too.', 'AI Engineer window answering a question about sorting notes, with a code sample'],
    ['Editor', 'and files', 'Open, edit and organise your projects. Select some code to ask the AI about just that part.', 'Code editor window with a file tree and a TypeScript file open'],
    ['Terminal,', 'next to your code', 'Run commands in your project folder without leaving the workspace.', 'Terminal window with the command git status typed in'],
    ['Git,', 'built in', 'Commit, pull and push, with sign-in for private repositories over HTTPS.', 'Repositories window with history, pull and push buttons for each project'],
    ['Nothing leaves', 'without your yes', 'Pushing code to a server waits for you to press and hold. You see what goes where first.', 'Approval request for a git push, listing the project, files and destination, with a Hold to approve button'],
    ['Arrange it', 'your way', 'Switch between window layouts to suit the task.', 'Four windows arranged side by side: AI, editor, terminal and Git'],
  ],
  status: ['Where', 'we are', 'DevDesk is an early alpha. The main tools run on PC and in an Android emulator.', 'Testing on a real headset comes next, covering hand control, comfort, speed and battery life. It is built to work without a PC or an internet connection. Features may change before release.', 'Tell us how you would use it, or ask to hear when testing opens.', 'Contact us'],
  note: 'The windows show a development version with demonstration data. The bear and travel scenes are composed images. Use while travelling has not been tested yet.',
};

const es: typeof en = {
  title: 'OSolution DevDesk | Espacio de trabajo para desarrolladores en realidad mixta',
  description: 'IA, editor de código, terminal, archivos y Git en ventanas flotantes. Un espacio de trabajo en realidad mixta para desarrolladores, en desarrollo en SaaSolution.',
  nav: ['Página', 'Ir a los detalles', 'Contacto'],
  hero: ['Tu espacio de trabajo.', 'Más allá de las pantallas.', 'IA, editor de código, terminal, archivos y Git en ventanas a tu alrededor. Diseñado para visores autónomos de realidad mixta. En desarrollo.'],
  putOn: ['Ponte', 'tu escritorio'],
  places: ['En el avión', 'En el tren', 'En el asiento trasero', 'En el autobús'],
  chapters: [
    ['Todo,', 'a tu alrededor', 'Tus herramientas se abren como ventanas flotantes, así que tu espacio de trabajo ya no tiene el tamaño de un monitor.', 'Ventana de inicio con proyectos recientes, batería, memoria, almacenamiento y estado de la IA local'],
    ['IA que funciona', 'en el visor', 'Pregunta sobre tu trabajo a un modelo de lenguaje en el dispositivo. Con un modelo local, tus conversaciones también se quedan ahí.', 'Ventana de AI Engineer que responde a una pregunta sobre cómo ordenar notas, con un ejemplo de código'],
    ['Editor', 'y archivos', 'Abre, edita y organiza tus proyectos. Selecciona un fragmento de código para preguntar a la IA solo por esa parte.', 'Ventana del editor de código con un árbol de archivos y un archivo TypeScript abierto'],
    ['Terminal,', 'junto a tu código', 'Ejecuta comandos en la carpeta de tu proyecto sin salir del espacio de trabajo.', 'Ventana de terminal con el comando git status escrito'],
    ['Git,', 'integrado', 'Haz commit, pull y push, con inicio de sesión para repositorios privados por HTTPS.', 'Ventana de repositorios con botones de historial, pull y push para cada proyecto'],
    ['Nada sale', 'sin tu sí', 'Para enviar código a un servidor, tienes que mantener pulsado el botón. Antes ves qué se envía y adónde.', 'Solicitud de aprobación de un git push con el proyecto, los archivos, el destino y un botón que hay que mantener pulsado'],
    ['Organízalo', 'a tu manera', 'Cambia la disposición de las ventanas según la tarea.', 'Cuatro ventanas una al lado de otra: IA, editor, terminal y Git'],
  ],
  status: ['En qué punto', 'estamos', 'DevDesk es una versión alfa temprana. Las herramientas principales funcionan en PC y en un emulador de Android.', 'El siguiente paso es probarlo en un visor real: control con las manos, comodidad, velocidad y batería. Está pensado para funcionar sin PC ni conexión a internet. Las funciones pueden cambiar antes del lanzamiento.', 'Cuéntanos cómo lo usarías o pídenos que te avisemos cuando se abran las pruebas.', 'Contactar'],
  note: 'Las ventanas muestran una versión en desarrollo con datos de demostración. Las escenas del oso y de los viajes son imágenes compuestas. El uso durante un viaje aún no se ha probado.',
};

const nl: typeof en = {
  title: 'OSolution DevDesk | Werkomgeving voor ontwikkelaars in mixed reality',
  description: 'AI, code-editor, terminal, bestanden en Git in zwevende vensters. Een mixed-realitywerkomgeving voor ontwikkelaars, in ontwikkeling bij SaaSolution.',
  nav: ['Pagina', 'Naar de details', 'Contact'],
  hero: ['Jouw werkplek.', 'Voorbij het scherm.', 'AI, code-editor, terminal, bestanden en Git in vensters om je heen. Ontworpen voor zelfstandige mixed-realityheadsets. In ontwikkeling.'],
  putOn: ['Zet je', 'bureau op'],
  places: ['In het vliegtuig', 'In de trein', 'Op de achterbank', 'In de bus'],
  chapters: [
    ['Alles', 'om je heen', 'Je tools openen als zwevende vensters, dus je werkplek is niet langer zo groot als een monitor.', 'Startvenster met recente projecten, batterij, geheugen, opslag en status van de lokale AI'],
    ['AI die draait', 'op de headset', 'Stel vragen over je werk aan een taalmodel op het apparaat. Met een lokaal model blijven ook je gesprekken daar.', 'Venster van AI Engineer met een antwoord op een vraag over het sorteren van notities, met een codevoorbeeld'],
    ['Editor', 'en bestanden', 'Open, bewerk en orden je projecten. Selecteer een stuk code om de AI alleen daarover iets te vragen.', 'Venster van de code-editor met een bestandsstructuur en een geopend TypeScript-bestand'],
    ['Terminal,', 'naast je code', 'Voer opdrachten uit in je projectmap zonder de werkomgeving te verlaten.', 'Terminalvenster met de getypte opdracht git status'],
    ['Git,', 'ingebouwd', 'Commit, pull en push, met aanmelding voor privérepository’s via HTTPS.', 'Venster met repository’s en knoppen voor geschiedenis, pull en push per project'],
    ['Niets gaat weg', 'zonder jouw ja', 'Code naar een server sturen kan pas als je de knop ingedrukt houdt. Je ziet eerst wat waarheen gaat.', 'Goedkeuringsverzoek voor een git push met project, bestanden, bestemming en een knop om ingedrukt te houden'],
    ['Deel het in', 'zoals jij wilt', 'Wissel tussen vensterindelingen die bij je taak passen.', 'Vier vensters naast elkaar: AI, editor, terminal en Git'],
  ],
  status: ['Waar', 'we staan', 'DevDesk is een vroege alfaversie. De belangrijkste tools werken op pc en in een Android-emulator.', 'De volgende stap is testen op een echte headset: handbediening, comfort, snelheid en batterijduur. Het is gemaakt om zonder pc of internetverbinding te werken. Functies kunnen vóór de release nog veranderen.', 'Vertel ons hoe je het zou gebruiken, of vraag ons je te laten weten wanneer het testen begint.', 'Neem contact op'],
  note: 'De vensters tonen een ontwikkelversie met demonstratiegegevens. De scènes met de beer en onderweg zijn samengestelde beelden. Gebruik tijdens het reizen is nog niet getest.',
};

const de: typeof en = {
  title: 'OSolution DevDesk | Arbeitsumgebung für Entwickler in Mixed Reality',
  description: 'KI, Code-Editor, Terminal, Dateien und Git in schwebenden Fenstern. Eine Mixed-Reality-Arbeitsumgebung für Entwickler, in Entwicklung bei SaaSolution.',
  nav: ['Seite', 'Zu den Details', 'Kontakt'],
  hero: ['Ihr Workspace.', 'Jenseits des Bildschirms.', 'KI, Code-Editor, Terminal, Dateien und Git in Fenstern um Sie herum. Entwickelt für eigenständige Mixed-Reality-Headsets. In Entwicklung.'],
  putOn: ['Desk', 'aufsetzen'],
  places: ['Im Flugzeug', 'Im Zug', 'Auf dem Rücksitz', 'Im Bus'],
  chapters: [
    ['Alles', 'um Sie herum', 'Ihre Werkzeuge öffnen sich als schwebende Fenster. So ist Ihr Arbeitsplatz nicht mehr auf die Größe eines Monitors beschränkt.', 'Startfenster mit aktuellen Projekten, Akku, Arbeitsspeicher, Speicherplatz und Status der lokalen KI'],
    ['KI, die', 'auf dem Headset läuft', 'Stellen Sie einem Sprachmodell auf dem Gerät Fragen zu Ihrer Arbeit. Mit einem lokalen Modell bleiben auch Ihre Gespräche dort.', 'Fenster von AI Engineer mit der Antwort auf eine Frage zum Sortieren von Notizen und einem Codebeispiel'],
    ['Editor', 'und Dateien', 'Öffnen, bearbeiten und ordnen Sie Ihre Projekte. Markieren Sie Code, um die KI nur zu dieser Stelle zu befragen.', 'Fenster des Code-Editors mit Dateibaum und geöffneter TypeScript-Datei'],
    ['Terminal,', 'neben Ihrem Code', 'Führen Sie Befehle in Ihrem Projektordner aus, ohne die Arbeitsumgebung zu verlassen.', 'Terminalfenster mit dem eingegebenen Befehl git status'],
    ['Git,', 'integriert', 'Commit, Pull und Push, mit Anmeldung für private Repositorys über HTTPS.', 'Fenster mit Repositorys und Schaltflächen für Verlauf, Pull und Push je Projekt'],
    ['Nichts geht raus', 'ohne Ihr Ja', 'Code wird erst an einen Server gesendet, wenn Sie die Schaltfläche gedrückt halten. Vorher sehen Sie, was wohin geht.', 'Freigabeanfrage für einen git push mit Projekt, Dateien, Ziel und einer Schaltfläche zum Gedrückthalten'],
    ['Anordnen,', 'wie Sie möchten', 'Wechseln Sie zwischen Fensteranordnungen, passend zur Aufgabe.', 'Vier Fenster nebeneinander: KI, Editor, Terminal und Git'],
  ],
  status: ['Wo wir', 'stehen', 'DevDesk ist eine frühe Alphaversion. Die wichtigsten Werkzeuge laufen auf dem PC und in einem Android-Emulator.', 'Als Nächstes folgen Tests auf einem echten Headset: Handsteuerung, Komfort, Geschwindigkeit und Akkulaufzeit. DevDesk ist dafür gebaut, ohne PC und ohne Internetverbindung zu funktionieren. Funktionen können sich vor der Veröffentlichung noch ändern.', 'Erzählen Sie uns, wie Sie DevDesk nutzen würden, oder lassen Sie sich informieren, wenn die Tests beginnen.', 'Kontakt aufnehmen'],
  note: 'Die Fenster zeigen eine Entwicklungsversion mit Demonstrationsdaten. Die Szenen mit dem Bären und unterwegs sind zusammengesetzte Bilder. Die Nutzung auf Reisen wurde noch nicht getestet.',
};

const fr: typeof en = {
  title: 'OSolution DevDesk | Espace de travail pour développeurs en réalité mixte',
  description: 'IA, éditeur de code, terminal, fichiers et Git dans des fenêtres flottantes. Un espace de travail en réalité mixte pour développeurs, en développement chez SaaSolution.',
  nav: ['Page', 'Voir les détails', 'Contact'],
  hero: ['Votre espace de travail.', 'Au-\u2060delà des écrans.', 'IA, éditeur de code, terminal, fichiers et Git dans des fenêtres autour de vous. Conçu pour les casques de réalité mixte autonomes. En développement.'],
  putOn: ['Enfilez', 'votre bureau'],
  places: ['Dans l’avion', 'Dans le train', 'Sur la banquette arrière', 'Dans le bus'],
  chapters: [
    ['Tout,', 'autour de vous', 'Vos outils s’ouvrent dans des fenêtres flottantes : votre espace de travail n’a plus la taille d’un écran.', 'Fenêtre d’accueil avec projets récents, batterie, mémoire, stockage et état de l’IA locale'],
    ['Une IA', 'dans le casque', 'Posez des questions sur votre travail à un modèle de langage installé sur l’appareil. Avec un modèle local, vos conversations y restent aussi.', 'Fenêtre AI Engineer répondant à une question sur le tri de notes, avec un exemple de code'],
    ['Éditeur', 'et fichiers', 'Ouvrez, modifiez et organisez vos projets. Sélectionnez du code pour interroger l’IA uniquement sur ce passage.', 'Fenêtre de l’éditeur de code avec une arborescence et un fichier TypeScript ouvert'],
    ['Un terminal', 'à côté du code', 'Exécutez des commandes dans le dossier de votre projet sans quitter l’espace de travail.', 'Fenêtre de terminal avec la commande git status saisie'],
    ['Git,', 'intégré', 'Commit, pull et push, avec connexion aux dépôts privés via HTTPS.', 'Fenêtre des dépôts avec boutons d’historique, de pull et de push pour chaque projet'],
    ['Rien ne sort', 'sans votre accord', 'Pour envoyer du code vers un serveur, vous devez maintenir le bouton enfoncé. Vous voyez d’abord ce qui part et où.', 'Demande d’approbation d’un git push indiquant le projet, les fichiers, la destination et un bouton à maintenir enfoncé'],
    ['Organisez tout', 'à votre façon', 'Changez la disposition des fenêtres selon la tâche.', 'Quatre fenêtres côte à côte : IA, éditeur, terminal et Git'],
  ],
  status: ['Où nous', 'en sommes', 'DevDesk est une version alpha précoce. Les principaux outils fonctionnent sur PC et dans un émulateur Android.', 'Prochaine étape : les essais sur un vrai casque, pour le contrôle avec les mains, le confort, la vitesse et l’autonomie. DevDesk est conçu pour fonctionner sans PC ni connexion internet. Les fonctionnalités peuvent changer avant la sortie.', 'Dites-nous comment vous l’utiliseriez, ou demandez à être informé de l’ouverture des essais.', 'Nous contacter'],
  note: 'Les fenêtres montrent une version en développement avec des données de démonstration. Les scènes de l’ours et de voyage sont des images composées. L’utilisation en déplacement n’a pas encore été testée.',
};

const pt: typeof en = {
  title: 'OSolution DevDesk | Espaço de trabalho para programadores em realidade mista',
  description: 'IA, editor de código, terminal, ficheiros e Git em janelas flutuantes. Um espaço de trabalho em realidade mista para programadores, em desenvolvimento na SaaSolution.',
  nav: ['Página', 'Ver detalhes', 'Contacto'],
  hero: ['O seu espaço de trabalho.', 'Para além dos ecrãs.', 'IA, editor de código, terminal, ficheiros e Git em janelas à sua volta. Concebido para headsets autónomos de realidade mista. Em desenvolvimento.'],
  putOn: ['Coloque', 'a sua secretária'],
  places: ['No avião', 'No comboio', 'No banco de trás', 'No autocarro'],
  chapters: [
    ['Tudo', 'à sua volta', 'As suas ferramentas abrem em janelas flutuantes, por isso o seu espaço de trabalho já não tem o tamanho de um monitor.', 'Janela inicial com projetos recentes, bateria, memória, armazenamento e estado da IA local'],
    ['IA que funciona', 'no headset', 'Faça perguntas sobre o seu trabalho a um modelo de linguagem no dispositivo. Com um modelo local, as suas conversas também ficam lá.', 'Janela do AI Engineer a responder a uma pergunta sobre a ordenação de notas, com um exemplo de código'],
    ['Editor', 'e ficheiros', 'Abra, edite e organize os seus projetos. Selecione um excerto de código para perguntar à IA apenas sobre essa parte.', 'Janela do editor de código com uma árvore de ficheiros e um ficheiro TypeScript aberto'],
    ['Terminal,', 'ao lado do código', 'Execute comandos na pasta do projeto sem sair do espaço de trabalho.', 'Janela do terminal com o comando git status escrito'],
    ['Git,', 'integrado', 'Faça commit, pull e push, com início de sessão para repositórios privados por HTTPS.', 'Janela de repositórios com botões de histórico, pull e push para cada projeto'],
    ['Nada sai', 'sem o seu sim', 'Para enviar código para um servidor, tem de manter o botão premido. Antes disso, vê o que é enviado e para onde.', 'Pedido de aprovação de um git push com o projeto, os ficheiros, o destino e um botão para manter premido'],
    ['Organize', 'à sua maneira', 'Mude a disposição das janelas de acordo com a tarefa.', 'Quatro janelas lado a lado: IA, editor, terminal e Git'],
  ],
  status: ['Em que ponto', 'estamos', 'O DevDesk é uma versão alfa inicial. As principais ferramentas funcionam no PC e num emulador de Android.', 'O próximo passo é testar num headset real: controlo com as mãos, conforto, velocidade e autonomia da bateria. Foi concebido para funcionar sem PC nem ligação à internet. As funcionalidades podem mudar antes do lançamento.', 'Diga-nos como o utilizaria ou peça para ser avisado quando os testes abrirem.', 'Contacte-nos'],
  note: 'As janelas mostram uma versão em desenvolvimento com dados de demonstração. As cenas do urso e de viagem são imagens compostas. A utilização em viagem ainda não foi testada.',
};

const ar: typeof en = {
  title: 'OSolution DevDesk | مساحة عمل للمطورين في الواقع المختلط',
  description: 'ذكاء اصطناعي ومحرر أكواد وطرفية وملفات وGit في نوافذ عائمة. مساحة عمل للمطورين في الواقع المختلط، قيد التطوير لدى SaaSolution.',
  nav: ['الصفحة', 'إلى التفاصيل', 'اتصل بنا'],
  hero: ['مساحة عملك.', 'أبعد من الشاشات.', 'ذكاء اصطناعي ومحرر أكواد وطرفية وملفات وGit في نوافذ من حولك. مصممة لنظارات الواقع المختلط المستقلة. قيد التطوير.'],
  putOn: ['ارتدِ', 'مكتبك'],
  places: ['في الطائرة', 'في القطار', 'في المقعد الخلفي', 'في الحافلة'],
  chapters: [
    ['كل شيء', 'من حولك', 'تفتح أدواتك في نوافذ عائمة، فلا تعود مساحة عملك محدودة بحجم الشاشة.', 'نافذة البداية وفيها المشاريع الأخيرة والبطارية والذاكرة والتخزين وحالة الذكاء الاصطناعي المحلي'],
    ['ذكاء اصطناعي', 'يعمل على النظارة', 'اطرح أسئلة عن عملك على نموذج لغوي يعمل على الجهاز. ومع النموذج المحلي تبقى محادثاتك عليه أيضًا.', 'نافذة AI Engineer تجيب عن سؤال حول ترتيب الملاحظات مع مثال برمجي'],
    ['المحرر', 'والملفات', 'افتح مشاريعك وعدّلها ونظّمها. حدّد جزءًا من الكود لتسأل الذكاء الاصطناعي عنه وحده.', 'نافذة محرر الأكواد وفيها شجرة ملفات وملف TypeScript مفتوح'],
    ['الطرفية', 'بجانب الكود', 'نفّذ الأوامر في مجلد مشروعك دون مغادرة مساحة العمل.', 'نافذة الطرفية وقد كُتب فيها الأمر git status'],
    ['Git', 'مدمج', 'نفّذ commit وpull وpush، مع تسجيل الدخول إلى المستودعات الخاصة عبر HTTPS.', 'نافذة المستودعات وفيها أزرار السجل وpull وpush لكل مشروع'],
    ['لا شيء يخرج', 'دون موافقتك', 'لا يُرسل الكود إلى أي خادم إلا بعد أن تضغط الزر باستمرار. وترى أولًا ما سيُرسل وإلى أين.', 'طلب موافقة على git push يعرض المشروع والملفات والوجهة وزرًا للضغط المستمر'],
    ['رتّبها', 'على طريقتك', 'بدّل بين ترتيبات النوافذ بما يناسب المهمة.', 'أربع نوافذ جنبًا إلى جنب: الذكاء الاصطناعي والمحرر والطرفية وGit'],
  ],
  status: ['أين وصلنا', 'الآن', 'DevDesk نسخة ألفا مبكرة. تعمل الأدوات الرئيسية على الحاسوب وفي محاكي Android.', 'الخطوة التالية هي الاختبار على نظارة حقيقية: التحكم باليدين والراحة والسرعة وعمر البطارية. وقد صُمم ليعمل دون حاسوب أو اتصال بالإنترنت. قد تتغير الميزات قبل الإصدار.', 'أخبرنا كيف ستستخدمه، أو اطلب أن نبلغك عند بدء الاختبارات.', 'تواصل معنا'],
  note: 'تعرض النوافذ نسخة قيد التطوير ببيانات تجريبية. مشاهد الدب والسفر صور مركّبة. ولم يُختبر الاستخدام أثناء السفر بعد.',
};

export const copy: Record<Locale, typeof en> = { en, es, nl, de, fr, pt, ar };
