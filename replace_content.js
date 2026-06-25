const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function walk(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walk(dirPath, callback) : callback(dirPath);
  });
}

const replacements = [
  { regex: /أكاديمية مستر أحمد حسن/g, to: 'أكاديمية مستر مسعود شوقي' },
  { regex: /مستر أحمد حسن/g, to: 'مستر مسعود شوقي' },
  { regex: /أحمد حسن/g, to: 'مسعود شوقي' },
  { regex: /أحمد/g, to: 'مسعود' },
  { regex: /أ\. سامي/g, to: 'أ. مسعود' },
  { regex: /سامي/g, to: 'مسعود' },
  { regex: /الأستاذ مسعود\؟/g, to: 'الأستاذ مسعود؟' }, // Just in case
  { regex: /علم الأحياء الحديث/g, to: 'علوم اللغة العربية' },
  { regex: /علم الأحياء/g, to: 'اللغة العربية' },
  { regex: /خبير الأحياء/g, to: 'خبير اللغة العربية' },
  { regex: /قسم الأحياء/g, to: 'قسم اللغة العربية' },
  { regex: /أسئلة الأحياء/g, to: 'أسئلة اللغة العربية' },
  { regex: /الأحياء/g, to: 'اللغة العربية' },
  { regex: /مدرس أحياء/g, to: 'مدرس لغة عربية' },
  { regex: /أحياء/g, to: 'لغة عربية' },
  { regex: /Biology Academy/g, to: 'Arabic Academy' },
  { regex: /Biology/g, to: 'Arabic' }
];

walk(srcDir, (filePath) => {
  if (['.ts', '.tsx', '.js', '.jsx'].includes(path.extname(filePath))) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    for (let r of replacements) {
      content = content.replace(r.regex, r.to);
    }

    if (content !== original) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Updated: ${filePath}`);
    }
  }
});
