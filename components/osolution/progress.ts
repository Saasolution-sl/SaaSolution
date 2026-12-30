import type { Locale } from '../../app/i18n/language-provider';

/**
 * Feature status and changes for every site language.
 * Facts come from PROGRESS.md, CHANGELOG.md and ROADMAP.md of the OSolution project.
 * Never move something to "working" for the headset before it ran on a real one.
 */
type Item = [name: string, text: string];
type Progress = {
  title: [string, string];
  updated: string;
  groups: [title: string, text: string, items: Item[]][];
  changesTitle: [string, string];
  changesText: string;
  changes: string[][];
};

export const updatedOn = '2026-12-30';
/** Newest first. Each entry of `changes` belongs to the date at the same place. */
export const changeDates = ['2026-12-30', '2026-12-29', '2026-12-28', '2026-12-27', '2026-12-26'];

const en: Progress = {
  title: ['Feature', 'status'],
  updated: 'Updated',
  groups: [
    ['Working in our tests', 'Tested on a PC, in an Android emulator, or both. Not yet on a headset.', [
      ['Windows and layouts', 'Tools open as separate windows, with ready-made layouts.'],
      ['AI chat', 'Answers from a language model on the device, without a connection.'],
      ['AI models', 'Download a model inside the app, pause it, or remove it. The list starts with two.'],
      ['Editor and files', 'Open, edit and organise your projects.'],
      ['Terminal', 'Runs one command at a time. Full-screen programs are not supported.'],
      ['Git', 'Commit, pull and push, with sign-in for private repositories over HTTPS.'],
      ['Push without a connection', 'A push you approved waits and is sent once the server can be reached.'],
      ['Notes and tasks', 'Markdown notes with search, preview, checklists and autosave.'],
      ['PDF reader', 'Pages, zoom and search, all offline.'],
      ['Protected projects', 'Commands and agents can only change their own project, and ask before using the network.'],
    ]],
    ['Built, not fully tested', 'These parts exist, but still need more testing.', [
      ['Coding agent', 'Makes small, clear changes in a copy of your project. You see every changed line before you apply it.'],
      ['Hand control', 'Works in simulation only. Real hands come with the headset tests.'],
      ['Voice input', 'Built, but not tested yet.'],
      ['Screen reader support', 'Checked with automatic tools and the keyboard, not yet by listening.'],
    ]],
    ['Next', 'Plans, not promises. The order may change.', [
      ['First tests on a headset', 'Hand control, comfort, speed, heat and battery life.'],
      ['Choosing the AI model', 'Based on measured speed, heat and memory use on the headset.'],
      ['Task list for the agent', 'Give it small jobs before a flight and review the results later.'],
      ['Backup on an external drive', 'A second copy of your projects, without a network.'],
    ]],
  ],
  changesTitle: ['Latest', 'changes'],
  changesText: 'What was added to the development version. There is no public download yet.',
  changes: [
    ['Download and remove AI models inside the app.', 'A small coding agent that shows its steps and can be stopped.'],
    ['Commands and agents stay inside their own project and ask before using the network.', 'Every built-in app can be used with a keyboard.'],
    ['New apps: Notes and tasks, and a PDF reader.', 'An approved push waits for a connection and then sends itself.', 'Open source licences can be read inside the app.'],
    ['New name, OSolution DevDesk, with the bear.', 'The app now contains Git and the software that runs local AI, and is designed to work without a PC.', 'Pull combines changes, and stops when both sides changed the same lines.', 'New glass design for every screen.'],
    ['First build, with windows, layouts, AI chat, editor, terminal, files and Git.'],
  ],
};

const es: Progress = {
  title: ['Estado de', 'las funciones'],
  updated: 'Actualizado el',
  groups: [
    ['Funciona en nuestras pruebas', 'Probado en un PC, en un emulador de Android o en ambos. Todavía no en un visor.', [
      ['Ventanas y distribuciones', 'Las herramientas se abren en ventanas separadas, con distribuciones ya preparadas.'],
      ['Chat con IA', 'Respuestas de un modelo de lenguaje en el dispositivo, sin conexión.'],
      ['Modelos de IA', 'Descarga un modelo en la aplicación, pausa la descarga o elimínalo. La lista empieza con dos.'],
      ['Editor y archivos', 'Abre, edita y organiza tus proyectos.'],
      ['Terminal', 'Ejecuta un comando cada vez. No admite programas a pantalla completa.'],
      ['Git', 'Commit, pull y push, con inicio de sesión para repositorios privados por HTTPS.'],
      ['Push sin conexión', 'Un push que has aprobado espera y se envía cuando el servidor está disponible.'],
      ['Notas y tareas', 'Notas en Markdown con búsqueda, vista previa, listas y guardado automático.'],
      ['Lector de PDF', 'Páginas, zoom y búsqueda, todo sin conexión.'],
      ['Proyectos protegidos', 'Los comandos y agentes solo pueden cambiar su propio proyecto y preguntan antes de usar la red.'],
    ]],
    ['Creado, sin probar del todo', 'Estas partes existen, pero necesitan más pruebas.', [
      ['Agente de programación', 'Hace cambios pequeños y claros en una copia de tu proyecto. Ves cada línea modificada antes de aplicarla.'],
      ['Control con las manos', 'Funciona solo en simulación. Las manos reales llegarán con las pruebas en el visor.'],
      ['Entrada de voz', 'Creada, pero aún sin probar.'],
      ['Lector de pantalla', 'Comprobado con herramientas automáticas y teclado, todavía no escuchándolo.'],
    ]],
    ['Lo siguiente', 'Son planes, no promesas. El orden puede cambiar.', [
      ['Primeras pruebas en un visor', 'Control con las manos, comodidad, velocidad, calor y batería.'],
      ['Elección del modelo de IA', 'Según la velocidad, el calor y la memoria medidos en el visor.'],
      ['Lista de tareas para el agente', 'Dale trabajos pequeños antes de un vuelo y revisa los resultados después.'],
      ['Copia en un disco externo', 'Una segunda copia de tus proyectos, sin red.'],
    ]],
  ],
  changesTitle: ['Últimos', 'cambios'],
  changesText: 'Lo que se ha añadido a la versión en desarrollo. Todavía no hay descarga pública.',
  changes: [
    ['Descarga y eliminación de modelos de IA en la aplicación.', 'Un pequeño agente de programación que muestra sus pasos y se puede detener.'],
    ['Los comandos y agentes se quedan en su propio proyecto y preguntan antes de usar la red.', 'Todas las aplicaciones integradas se pueden usar con el teclado.'],
    ['Nuevas aplicaciones: Notas y tareas, y un lector de PDF.', 'Un push aprobado espera a tener conexión y se envía solo.', 'Las licencias de código abierto se pueden leer en la aplicación.'],
    ['Nuevo nombre, OSolution DevDesk, con el oso.', 'La aplicación ya incluye Git y el programa que ejecuta la IA local y está pensada para funcionar sin PC.', 'Pull combina los cambios y se detiene si ambos lados modificaron las mismas líneas.', 'Nuevo diseño de cristal en todas las pantallas.'],
    ['Primera versión, con ventanas, distribuciones, chat con IA, editor, terminal, archivos y Git.'],
  ],
};

const nl: Progress = {
  title: ['Status van', 'de functies'],
  updated: 'Bijgewerkt op',
  groups: [
    ['Werkt in onze tests', 'Getest op een pc, in een Android-emulator of allebei. Nog niet op een headset.', [
      ['Vensters en indelingen', 'Tools openen in aparte vensters, met kant-en-klare indelingen.'],
      ['AI-chat', 'Antwoorden van een taalmodel op het apparaat, zonder verbinding.'],
      ['AI-modellen', 'Download een model in de app, pauzeer de download of verwijder het. De lijst begint met twee.'],
      ['Editor en bestanden', 'Open, bewerk en orden je projecten.'],
      ['Terminal', 'Voert één opdracht tegelijk uit. Programma’s op volledig scherm werken niet.'],
      ['Git', 'Commit, pull en push, met aanmelding voor privérepository’s via HTTPS.'],
      ['Push zonder verbinding', 'Een push die je hebt goedgekeurd wacht en wordt verstuurd zodra de server bereikbaar is.'],
      ['Notities en taken', 'Markdown-notities met zoeken, voorbeeld, checklists en automatisch opslaan.'],
      ['Pdf-lezer', 'Pagina’s, zoomen en zoeken, allemaal offline.'],
      ['Beschermde projecten', 'Opdrachten en agents kunnen alleen hun eigen project wijzigen en vragen het eerst voordat ze het netwerk gebruiken.'],
    ]],
    ['Gebouwd, nog niet volledig getest', 'Deze onderdelen bestaan, maar moeten nog verder worden getest.', [
      ['Programmeeragent', 'Maakt kleine, duidelijke wijzigingen in een kopie van je project. Je ziet elke gewijzigde regel voordat je die toepast.'],
      ['Handbediening', 'Werkt alleen in een simulatie. Echte handen volgen bij de tests op de headset.'],
      ['Spraakinvoer', 'Gebouwd, maar nog niet getest.'],
      ['Schermlezer', 'Gecontroleerd met automatische hulpmiddelen en het toetsenbord, nog niet door te luisteren.'],
    ]],
    ['Hierna', 'Plannen, geen beloftes. De volgorde kan veranderen.', [
      ['Eerste tests op een headset', 'Handbediening, comfort, snelheid, warmte en batterijduur.'],
      ['Keuze van het AI-model', 'Op basis van gemeten snelheid, warmte en geheugengebruik op de headset.'],
      ['Takenlijst voor de agent', 'Geef hem kleine klussen vóór een vlucht en bekijk de resultaten later.'],
      ['Kopie op een externe schijf', 'Een tweede kopie van je projecten, zonder netwerk.'],
    ]],
  ],
  changesTitle: ['Laatste', 'wijzigingen'],
  changesText: 'Wat er aan de ontwikkelversie is toegevoegd. Er is nog geen openbare download.',
  changes: [
    ['AI-modellen downloaden en verwijderen in de app.', 'Een kleine programmeeragent die zijn stappen toont en die je kunt stoppen.'],
    ['Opdrachten en agents blijven binnen hun eigen project en vragen het eerst voordat ze het netwerk gebruiken.', 'Elke ingebouwde app is met een toetsenbord te gebruiken.'],
    ['Nieuwe apps: Notities en taken, en een pdf-lezer.', 'Een goedgekeurde push wacht op verbinding en verstuurt zichzelf daarna.', 'Opensourcelicenties zijn in de app te lezen.'],
    ['Nieuwe naam, OSolution DevDesk, met de beer.', 'De app bevat nu Git en de software voor lokale AI en is gemaakt om zonder pc te werken.', 'Pull voegt wijzigingen samen en stopt als beide kanten dezelfde regels hebben gewijzigd.', 'Nieuw glasontwerp voor elk scherm.'],
    ['Eerste versie, met vensters, indelingen, AI-chat, editor, terminal, bestanden en Git.'],
  ],
};

const de: Progress = {
  title: ['Stand der', 'Funktionen'],
  updated: 'Aktualisiert am',
  groups: [
    ['Funktioniert in unseren Tests', 'Getestet auf einem PC, in einem Android-Emulator oder beidem. Noch nicht auf einem Headset.', [
      ['Fenster und Layouts', 'Werkzeuge öffnen sich in eigenen Fenstern, mit fertigen Layouts.'],
      ['KI-Chat', 'Antworten eines Sprachmodells auf dem Gerät, ohne Verbindung.'],
      ['KI-Modelle', 'Laden Sie ein Modell in der App herunter, pausieren Sie den Download oder entfernen Sie es. Die Liste beginnt mit zwei.'],
      ['Editor und Dateien', 'Öffnen, bearbeiten und ordnen Sie Ihre Projekte.'],
      ['Terminal', 'Führt jeweils einen Befehl aus. Vollbildprogramme werden nicht unterstützt.'],
      ['Git', 'Commit, Pull und Push, mit Anmeldung für private Repositorys über HTTPS.'],
      ['Push ohne Verbindung', 'Ein von Ihnen genehmigter Push wartet und wird gesendet, sobald der Server erreichbar ist.'],
      ['Notizen und Aufgaben', 'Markdown-Notizen mit Suche, Vorschau, Checklisten und automatischem Speichern.'],
      ['PDF-Reader', 'Seiten, Zoom und Suche, alles offline.'],
      ['Geschützte Projekte', 'Befehle und Agenten können nur ihr eigenes Projekt ändern und fragen, bevor sie das Netzwerk nutzen.'],
    ]],
    ['Gebaut, noch nicht vollständig getestet', 'Diese Teile gibt es schon, sie müssen aber weiter getestet werden.', [
      ['Programmieragent', 'Macht kleine, klare Änderungen in einer Kopie Ihres Projekts. Sie sehen jede geänderte Zeile, bevor Sie sie übernehmen.'],
      ['Handsteuerung', 'Funktioniert nur in der Simulation. Echte Hände folgen mit den Headset-Tests.'],
      ['Spracheingabe', 'Gebaut, aber noch nicht getestet.'],
      ['Screenreader', 'Mit automatischen Werkzeugen und der Tastatur geprüft, noch nicht durch Zuhören.'],
    ]],
    ['Als Nächstes', 'Pläne, keine Versprechen. Die Reihenfolge kann sich ändern.', [
      ['Erste Tests auf einem Headset', 'Handsteuerung, Komfort, Geschwindigkeit, Wärme und Akkulaufzeit.'],
      ['Auswahl des KI-Modells', 'Nach gemessener Geschwindigkeit, Wärme und Speichernutzung auf dem Headset.'],
      ['Aufgabenliste für den Agenten', 'Geben Sie ihm vor einem Flug kleine Aufgaben und prüfen Sie die Ergebnisse später.'],
      ['Kopie auf einem externen Laufwerk', 'Eine zweite Kopie Ihrer Projekte, ohne Netzwerk.'],
    ]],
  ],
  changesTitle: ['Letzte', 'Änderungen'],
  changesText: 'Was zur Entwicklungsversion hinzugekommen ist. Es gibt noch keinen öffentlichen Download.',
  changes: [
    ['KI-Modelle in der App herunterladen und entfernen.', 'Ein kleiner Programmieragent, der seine Schritte zeigt und sich stoppen lässt.'],
    ['Befehle und Agenten bleiben in ihrem eigenen Projekt und fragen, bevor sie das Netzwerk nutzen.', 'Jede integrierte App lässt sich mit der Tastatur bedienen.'],
    ['Neue Apps: Notizen und Aufgaben sowie ein PDF-Reader.', 'Ein genehmigter Push wartet auf eine Verbindung und wird dann von selbst gesendet.', 'Open-Source-Lizenzen lassen sich in der App lesen.'],
    ['Neuer Name, OSolution DevDesk, mit dem Bären.', 'Die App enthält jetzt Git und die Software für lokale KI und ist dafür gebaut, ohne PC zu funktionieren.', 'Pull führt Änderungen zusammen und stoppt, wenn beide Seiten dieselben Zeilen geändert haben.', 'Neues Glasdesign für jeden Bildschirm.'],
    ['Erste Version mit Fenstern, Layouts, KI-Chat, Editor, Terminal, Dateien und Git.'],
  ],
};

const fr: Progress = {
  title: ['État des', 'fonctionnalités'],
  updated: 'Mis à jour le',
  groups: [
    ['Fonctionne dans nos essais', 'Testé sur un PC, dans un émulateur Android ou les deux. Pas encore sur un casque.', [
      ['Fenêtres et dispositions', 'Les outils s’ouvrent dans des fenêtres séparées, avec des dispositions prêtes à l’emploi.'],
      ['Chat IA', 'Les réponses d’un modèle de langage sur l’appareil, sans connexion.'],
      ['Modèles d’IA', 'Téléchargez un modèle dans l’application, mettez en pause ou supprimez-le. La liste commence avec deux modèles.'],
      ['Éditeur et fichiers', 'Ouvrez, modifiez et organisez vos projets.'],
      ['Terminal', 'Exécute une commande à la fois. Les programmes en plein écran ne sont pas pris en charge.'],
      ['Git', 'Commit, pull et push, avec connexion aux dépôts privés en HTTPS.'],
      ['Push sans connexion', 'Un push que vous avez approuvé attend, puis part dès que le serveur est joignable.'],
      ['Notes et tâches', 'Notes en Markdown avec recherche, aperçu, listes à cocher et enregistrement automatique.'],
      ['Lecteur PDF', 'Pages, zoom et recherche, le tout hors ligne.'],
      ['Projets protégés', 'Les commandes et les agents ne peuvent modifier que leur propre projet et demandent avant d’utiliser le réseau.'],
    ]],
    ['Créé, pas entièrement testé', 'Ces parties existent, mais demandent encore des essais.', [
      ['Agent de programmation', 'Fait de petites modifications claires dans une copie de votre projet. Vous voyez chaque ligne modifiée avant de l’appliquer.'],
      ['Contrôle avec les mains', 'Fonctionne uniquement en simulation. Les vraies mains viendront avec les essais sur casque.'],
      ['Saisie vocale', 'Créée, mais pas encore testée.'],
      ['Lecteur d’écran', 'Vérifié avec des outils automatiques et le clavier, pas encore à l’écoute.'],
    ]],
    ['La suite', 'Des projets, pas des promesses. L’ordre peut changer.', [
      ['Premiers essais sur un casque', 'Contrôle avec les mains, confort, vitesse, chaleur et autonomie.'],
      ['Choix du modèle d’IA', 'Selon la vitesse, la chaleur et la mémoire mesurées sur le casque.'],
      ['Liste de tâches pour l’agent', 'Confiez-lui de petits travaux avant un vol et vérifiez les résultats plus tard.'],
      ['Copie sur un disque externe', 'Une deuxième copie de vos projets, sans réseau.'],
    ]],
  ],
  changesTitle: ['Derniers', 'changements'],
  changesText: 'Ce qui a été ajouté à la version en développement. Il n’y a pas encore de téléchargement public.',
  changes: [
    ['Téléchargement et suppression de modèles d’IA dans l’application.', 'Un petit agent de programmation qui montre ses étapes et que l’on peut arrêter.'],
    ['Les commandes et les agents restent dans leur propre projet et demandent avant d’utiliser le réseau.', 'Toutes les applications intégrées s’utilisent au clavier.'],
    ['Nouvelles applications : Notes et tâches, et un lecteur PDF.', 'Un push approuvé attend une connexion, puis part tout seul.', 'Les licences open source se lisent dans l’application.'],
    ['Nouveau nom, OSolution DevDesk, avec l’ours.', 'L’application contient désormais Git et le logiciel de l’IA locale et est conçue pour fonctionner sans PC.', 'Pull combine les modifications et s’arrête si les deux côtés ont changé les mêmes lignes.', 'Nouveau design en verre pour chaque écran.'],
    ['Première version, avec fenêtres, dispositions, chat IA, éditeur, terminal, fichiers et Git.'],
  ],
};

const pt: Progress = {
  title: ['Estado das', 'funcionalidades'],
  updated: 'Atualizado em',
  groups: [
    ['Funciona nos nossos testes', 'Testado num PC, num emulador de Android ou em ambos. Ainda não num headset.', [
      ['Janelas e disposições', 'As ferramentas abrem em janelas separadas, com disposições já preparadas.'],
      ['Chat com IA', 'Respostas de um modelo de linguagem no dispositivo, sem ligação.'],
      ['Modelos de IA', 'Descarregue um modelo na aplicação, coloque em pausa ou remova-o. A lista começa com dois.'],
      ['Editor e ficheiros', 'Abra, edite e organize os seus projetos.'],
      ['Terminal', 'Executa um comando de cada vez. Não suporta programas em ecrã inteiro.'],
      ['Git', 'Commit, pull e push, com início de sessão para repositórios privados por HTTPS.'],
      ['Push sem ligação', 'Um push que aprovou espera e é enviado quando o servidor estiver acessível.'],
      ['Notas e tarefas', 'Notas em Markdown com pesquisa, pré-visualização, listas e gravação automática.'],
      ['Leitor de PDF', 'Páginas, zoom e pesquisa, tudo offline.'],
      ['Projetos protegidos', 'Os comandos e agentes só podem alterar o seu próprio projeto e perguntam antes de usar a rede.'],
    ]],
    ['Criado, sem testes completos', 'Estas partes existem, mas ainda precisam de mais testes.', [
      ['Agente de programação', 'Faz alterações pequenas e claras numa cópia do seu projeto. Vê cada linha alterada antes de a aplicar.'],
      ['Controlo com as mãos', 'Funciona apenas em simulação. As mãos reais chegam com os testes no headset.'],
      ['Entrada de voz', 'Criada, mas ainda não testada.'],
      ['Leitor de ecrã', 'Verificado com ferramentas automáticas e o teclado, ainda não por audição.'],
    ]],
    ['A seguir', 'São planos, não promessas. A ordem pode mudar.', [
      ['Primeiros testes num headset', 'Controlo com as mãos, conforto, velocidade, calor e autonomia.'],
      ['Escolha do modelo de IA', 'Com base na velocidade, no calor e na memória medidos no headset.'],
      ['Lista de tarefas para o agente', 'Dê-lhe pequenos trabalhos antes de um voo e reveja os resultados mais tarde.'],
      ['Cópia num disco externo', 'Uma segunda cópia dos seus projetos, sem rede.'],
    ]],
  ],
  changesTitle: ['Últimas', 'alterações'],
  changesText: 'O que foi acrescentado à versão em desenvolvimento. Ainda não há transferência pública.',
  changes: [
    ['Descarregar e remover modelos de IA na aplicação.', 'Um pequeno agente de programação que mostra os seus passos e pode ser parado.'],
    ['Os comandos e agentes ficam no seu próprio projeto e perguntam antes de usar a rede.', 'Todas as aplicações integradas podem ser usadas com o teclado.'],
    ['Novas aplicações: Notas e tarefas, e um leitor de PDF.', 'Um push aprovado espera por uma ligação e depois é enviado sozinho.', 'As licenças de código aberto podem ser lidas na aplicação.'],
    ['Novo nome, OSolution DevDesk, com o urso.', 'A aplicação já inclui o Git e o software da IA local e foi concebida para funcionar sem PC.', 'Pull combina as alterações e para se ambos os lados mudaram as mesmas linhas.', 'Novo design em vidro para todos os ecrãs.'],
    ['Primeira versão, com janelas, disposições, chat com IA, editor, terminal, ficheiros e Git.'],
  ],
};

const ar: Progress = {
  title: ['حالة', 'الميزات'],
  updated: 'آخر تحديث:',
  groups: [
    ['يعمل في اختباراتنا', 'اختُبر على حاسوب أو في محاكي Android أو على كليهما. ولم يُختبر بعد على نظارة.', [
      ['النوافذ والترتيبات', 'تُفتح الأدوات في نوافذ منفصلة، مع ترتيبات جاهزة.'],
      ['محادثة الذكاء الاصطناعي', 'إجابات من نموذج لغوي على الجهاز، دون اتصال.'],
      ['نماذج الذكاء الاصطناعي', 'نزّل نموذجًا داخل التطبيق أو أوقف التنزيل مؤقتًا أو احذف النموذج. تبدأ القائمة بنموذجين.'],
      ['المحرر والملفات', 'افتح مشاريعك وعدّلها ونظّمها.'],
      ['الطرفية', 'تنفّذ أمرًا واحدًا في كل مرة. ولا تدعم برامج ملء الشاشة.'],
      ['Git', 'عمليات commit وpull وpush، مع تسجيل الدخول إلى المستودعات الخاصة عبر HTTPS.'],
      ['Push دون اتصال', 'ينتظر الـ push الذي وافقت عليه، ثم يُرسل عندما يصبح الخادم متاحًا.'],
      ['الملاحظات والمهام', 'ملاحظات Markdown مع بحث ومعاينة وقوائم مهام وحفظ تلقائي.'],
      ['قارئ PDF', 'صفحات وتكبير وبحث، وكل ذلك دون اتصال.'],
      ['مشاريع محمية', 'لا يمكن للأوامر والوكلاء تغيير غير مشروعهم، ويطلبون الإذن قبل استخدام الشبكة.'],
    ]],
    ['مبني ولم يُختبر بالكامل', 'هذه الأجزاء موجودة، لكنها تحتاج إلى مزيد من الاختبار.', [
      ['وكيل البرمجة', 'يجري تغييرات صغيرة وواضحة في نسخة من مشروعك. وترى كل سطر تغيّر قبل تطبيقه.'],
      ['التحكم باليدين', 'يعمل في المحاكاة فقط. وستأتي تجربة الأيدي الحقيقية مع اختبارات النظارة.'],
      ['الإدخال الصوتي', 'مبني، لكنه لم يُختبر بعد.'],
      ['قارئ الشاشة', 'فُحص بأدوات آلية وبلوحة المفاتيح، ولم يُختبر بعد بالاستماع.'],
    ]],
    ['الخطوات التالية', 'هذه خطط وليست وعودًا. وقد يتغير الترتيب.', [
      ['أول اختبارات على نظارة', 'التحكم باليدين والراحة والسرعة والحرارة وعمر البطارية.'],
      ['اختيار نموذج الذكاء الاصطناعي', 'بحسب السرعة والحرارة والذاكرة المقيسة على النظارة.'],
      ['قائمة مهام للوكيل', 'أعطه أعمالًا صغيرة قبل رحلة جوية وراجع النتائج لاحقًا.'],
      ['نسخة على قرص خارجي', 'نسخة ثانية من مشاريعك، دون شبكة.'],
    ]],
  ],
  changesTitle: ['أحدث', 'التغييرات'],
  changesText: 'ما أُضيف إلى نسخة التطوير. لا يوجد تنزيل عام بعد.',
  changes: [
    ['تنزيل نماذج الذكاء الاصطناعي وحذفها داخل التطبيق.', 'وكيل برمجة صغير يعرض خطواته ويمكن إيقافه.'],
    ['تبقى الأوامر والوكلاء داخل مشروعهم ويطلبون الإذن قبل استخدام الشبكة.', 'يمكن استخدام كل التطبيقات المدمجة بلوحة المفاتيح.'],
    ['تطبيقات جديدة: الملاحظات والمهام، وقارئ PDF.', 'ينتظر الـ push الموافق عليه الاتصال ثم يُرسل تلقائيًا.', 'يمكن قراءة تراخيص المصادر المفتوحة داخل التطبيق.'],
    ['اسم جديد، OSolution DevDesk، مع الدب.', 'يحتوي التطبيق الآن على Git وعلى برنامج الذكاء الاصطناعي المحلي، وهو مصمم ليعمل دون حاسوب.', 'يدمج pull التغييرات ويتوقف إذا غيّر الطرفان الأسطر نفسها.', 'تصميم زجاجي جديد لكل الشاشات.'],
    ['النسخة الأولى، مع النوافذ والترتيبات ومحادثة الذكاء الاصطناعي والمحرر والطرفية والملفات وGit.'],
  ],
};

export const progress: Record<Locale, Progress> = { en, es, nl, de, fr, pt, ar };

/** Same text on server and in the browser: fixed time zone, Latin digits. */
export const formatDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : locale === 'en' ? 'en-GB' : locale === 'pt' ? 'pt-PT' : locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
