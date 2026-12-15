# អានសប្បាយ — កម្មវិធីកុមារអានរូបភាព

កម្មវិធីរៀនអានភាសាខ្មែរសម្រាប់កុមារ តាមអត្ថបទគំរូ និងពាក្យបិទជំនួសដោយរូបភាពតំណាង ប្រកបដោយភាពសប្បាយរីករាយ។

## របៀបបង្ហោះគេហទំព័រលើ GitHub Pages

កម្មវិធីនេះបានរៀបចំឯកសារ `.github/workflows/deploy.yml` និង `vite.config.ts` (`base: './'`) រួចជាស្រេចសម្រាប់ GitHub Pages៖

1. បើក Repository របស់អ្នកនៅលើ GitHub (ឧទាហរណ៍ `reading`)។
2. ចូលទៅកាន់ **Settings** → **Pages** (នៅម៉ឺនុយខាងឆ្វេង)។
3. នៅក្រោម **Build and deployment** → ត្រង់ **Source** សូមជ្រើសរើស **GitHub Actions**។
4. រាល់ពេលអ្នក Push កូដទៅ Branch `main` (ឬចូលទៅ **Actions** → **Deploy to GitHub Pages** → **Run workflow**) GitHub នឹង Build និងបង្ហោះកម្មវិធីដោយស្វ័យប្រវត្តិ។

## ដំណើរការលើម៉ាស៊ីនផ្ទាល់ខ្លួន

```bash
npm install
npm run dev
```
