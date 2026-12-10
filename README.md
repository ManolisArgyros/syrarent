# Syra Rent — static preview

Στατικό αντίγραφο του δημόσιου front-end από το παρεχόμενο αρχείο HTTrack. HTML, CSS και το υπάρχον compiled JavaScript. Δεν απαιτεί PHP, Laravel, Composer, npm ή βάση δεδομένων.

## Τοπική εκτέλεση

Ανοίξτε τον φάκελο στο VS Code και εκτελέστε το `index.html` μέσω Live Server. Εναλλακτικά:

```bash
python -m http.server 8000
```

Ανοίξτε http://localhost:8000/ (English) ή http://localhost:8000/el.html (Ελληνικά).

## GitHub

Δημιουργήστε νέο **private** repository (χωρίς αρχικό README) και εκτελέστε από τον φάκελο του project:

```bash
git init
git add .
git commit -m "Initial static Syra Rent preview"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Για GitHub Pages, εφόσον το επιτρέπει το πλάνο και έχετε δικαιώματα δημοσίευσης του υλικού: Settings → Pages → Deploy from a branch → main → / (root). Το `.nojekyll` διατηρεί τα στατικά αρχεία.

## Δομή
- `index.html`, `el.html`: αρχικές σελίδες.
- `c/`, `el/c/`, `vehicles*.html`: κατάλογοι και αποθηκευμένες παραλλαγές φίλτρων.
- `blog/`, `el/blog/`: άρθρα.
- `css/`, `js/`, `images/`, `media/`, `videos/`, `favicons/`: αρχεία εμφάνισης και πολυμέσων.
- `booking.html`, `el/booking.html`: ενημερωτικές σελίδες, χωρίς κρατήσεις.
- `STATIC-AUDIT.txt`: έλεγχος ύπαρξης τοπικών href/src/poster.

## Όρια
- Δεν είναι πλήρης πηγαίος κώδικας της αρχικής εφαρμογής: το CSS και το JavaScript είναι τα αποθηκευμένα compiled bundles.
- Δεν υπάρχουν πραγματικές κρατήσεις, τιμές σε πραγματικό χρόνο, πληρωμές, αποστολή email, login, διαχειριστικό ή βάση δεδομένων. Η αναζήτηση οδηγεί στον στατικό κατάλογο· τα φίλτρα είναι αποθηκευμένες σελίδες, όχι ζωντανή διαθεσιμότητα. Οι τιμές/ημερομηνίες που εμφανίζονται είναι στιγμιότυπα, όχι έγκυρες προσφορές.
- Οι φόρμες υποβολής απενεργοποιήθηκαν. Το CSP μπλοκάρει fetch/XHR και αποστολή φορμών. Παραμένουν εξωτερικοί σύνδεσμοι και ενσωματωμένος χάρτης Google. Το Google Fonts stylesheet αφαιρέθηκε (ενδέχεται να αλλάξει η τυπογραφία).
- Αφαιρέθηκαν cookies, cache/logs HTTrack, CSRF tokens, tracking scripts και αποθηκευμένα checkout/extras. Δεν έγινε πλήρης έλεγχος ασφαλείας ή δοκιμή εμφάνισης σε browser.
- Διατηρούνται τα υπάρχοντα credits. Δεν χορηγείται νέα άδεια χρήσης για τον κώδικα, τις γραμματοσειρές ή το υλικό τρίτων. Πριν από δημόσια ανάρτηση ή παραγωγική χρήση, επιβεβαιώστε γραπτώς τα δικαιώματα χρήσης και διανομής.
