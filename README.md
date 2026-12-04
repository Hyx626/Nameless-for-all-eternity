# Vĩnh Kiếp Vô Danh · trang đọc truyện

Trang web đọc tiểu thuyết **Vĩnh Kiếp Vô Danh** (*Nameless for All Eternity*). Làm bằng [Astro](https://astro.build), xuất ra trang tĩnh (chỉ gồm HTML, CSS, JS), không có quảng cáo hay theo dõi người đọc.

Mọi lệnh dưới đây chạy trong **PowerShell**, đứng ở thư mục dự án (thư mục chứa file `package.json`).

---

## 1. Cài đặt lần đầu

Cần có [Node.js](https://nodejs.org) bản 22.23 trở lên (kiểm tra bằng lệnh `node -v`).

Cài các gói mà dự án cần (tạo thư mục `node_modules`):

```powershell
npm install
```

Tạo file `.env` từ file mẫu:

```powershell
Copy-Item .env.example .env
```

Mở `.env` và điền `CHAPTER_SOURCE_DIR` là đường dẫn tới thư mục chứa các file `Chuong_*.md` của em. File `.env` chỉ nằm trên máy em và không bao giờ được đưa lên GitHub (đã có trong `.gitignore`).

## 2. Các lệnh hằng ngày

Chạy trang trên máy để xem và sửa. Mở http://localhost:4321, sửa file nào thì trang tự cập nhật; bấm `Ctrl + C` để dừng:

```powershell
npm run dev
```

Chạy như trên nhưng cho điện thoại cùng mạng Wi-Fi vào xem được, qua địa chỉ "Network" mà lệnh in ra:

```powershell
npm run dev -- --host
```

Kiểm tra lỗi kiểu dữ liệu và lỗi trong các file `.astro` / `.ts`:

```powershell
npm run check
```

Xuất bản trang hoàn chỉnh vào thư mục `dist/`. Đây là bản sẽ đưa lên mạng; chương nháp không có trong đó:

```powershell
npm run build
```

Xem thử bản trong `dist/` giống hệt khi lên mạng:

```powershell
npm run preview
```

---

## 3. Thêm chương mới

### Bước 1: viết chương trong thư mục bản thảo

Đặt tên file là `Chuong_<số>.md`, ví dụ `Chuong_2.md` hoặc `Chuong_02.md`. **Dòng đầu tiên** phải đúng mẫu:

```markdown
# Chương 2 — Tên chương
```

Dấu gạch giữa có thể là `—`, `–` hoặc `-`.

Hai kiểu ngắt cảnh trong thân chương:

| Viết trong file | Hiện trên trang |
|---|---|
| `---` (một dòng riêng) | ngắt cảnh nhỏ: vết nứt băng |
| `<p align="center">* * *</p>` | ngắt phần lớn: đồng hồ cát màu máu khô |

### Bước 2: chạy `sync`

Copy **tất cả** các chương từ thư mục bản thảo vào `src/content/chapters/`:

```powershell
npm run sync
```

Chỉ copy chương 2:

```powershell
npm run sync -- 2
```

Chỉ copy chương 1 tới 3 và chương 5:

```powershell
npm run sync -- 1-3 5
```

Script `sync` chỉ đọc đúng các file `Chuong_<số>.md` nằm **trực tiếp** trong thư mục đã ghi ở `.env`. Nó không vào thư mục con và không đọc bất kỳ file nào khác.

### Bước 3: điền thông tin chương

Lần đầu `sync` một chương, nó tạo file `src/content/chapters/chuong-02.md` với phần đầu (frontmatter) như sau:

```yaml
---
number: 2
titleVi: "Tên chương"
titleEn: ""
draft: true
---
```

| Trường | Ý nghĩa |
|---|---|
| `number` | số chương, lấy từ dòng tiêu đề |
| `titleVi` | tên chương tiếng Việt, lấy từ dòng tiêu đề |
| `titleEn` | tên tiếng Anh, em tự điền. Trang tiếng Anh dùng tên này làm tên lớn, tên tiếng Việt thành dòng nhỏ bên dưới. Để trống thì trang tiếng Anh hiện tên tiếng Việt. |
| `draft` | `true` = nháp: chỉ hiện khi chạy `npm run dev`, **không** có trong bản build. Đổi thành `false` khi muốn đăng. |
| `published` | ngày đăng, dạng `2026-12-02`. Thêm dòng này khi đổi `draft` thành `false`: RSS dùng ngày này để app đọc tin biết chương nào mới. |

**Cảnh báo nội dung** dùng chung cho cả truyện, không ghi theo từng chương. Danh sách nằm ở dòng `storyWarnings` trong `src/i18n/vi.ts` (và bản dịch trong `src/i18n/en.ts`), các mục cách nhau bằng ` / `. Lần đầu người đọc mở một chương, trang hiện hộp thoại cảnh báo với nút "Tôi hiểu, vào truyện". Bấm xong thì máy người đọc nhớ, không hỏi lại; nếu em sửa danh sách tiếng Việt thì người đọc cũ sẽ được hỏi lại một lần.

**Ảnh xem trước và RSS tự có, không cần làm gì thêm.** Mỗi chương được vẽ sẵn một ảnh 1200 × 630 (`/og/chuong-N.png`, bản tiếng Anh ở `/og/en/chuong-N.png`) gồm tên chương và đoạn mở đầu, hiện ra khi chia sẻ link lên Facebook, Discord, Zalo. Đoạn mở đầu cũng là câu mô tả của trang. Nguồn RSS nằm ở `/rss.xml` và `/en/rss.xml`, có link ở cuối trang mục lục. Câu mô tả chung của truyện là `siteDescription` trong `src/i18n/vi.ts` và `en.ts`.

Khi em sửa bản thảo rồi chạy `sync` lại, script **giữ nguyên** phần frontmatter em đã sửa và chỉ thay phần thân chương.

---

## 4. Viết một mục Codex

Mỗi mục là một file `.md` trong một trong ba thư mục:

| Thư mục | Nhóm |
|---|---|
| `src/content/codex/nhan-vat/` | Nhân vật |
| `src/content/codex/dia-danh/` | Địa danh |
| `src/content/codex/luat/` | Luật thế giới |

Tên file thành đường dẫn của mục. Ví dụ `nhan-vat/kaelen.md` sẽ nằm ở `/codex/nhan-vat/kaelen/`. Tên file chỉ nên dùng chữ không dấu, số và dấu `-`.

Có sẵn ba file mẫu (`mau-nhan-vat.md`, `mau-dia-danh.md`, `mau-luat.md`) để em copy rồi sửa. Một mục trông như sau:

```markdown
---
titleVi: "Tên mục"
titleEn: "English name"
unlockAfter: 3
order: 10
draft: false
bodyEn: |
  First paragraph in English.

  Second paragraph.
---

Nội dung tiếng Việt viết ở đây, dùng Markdown như khi viết chương.
```

| Trường | Ý nghĩa |
|---|---|
| `titleVi`, `titleEn` | tên mục; nếu thiếu `titleEn`, giao diện tiếng Anh dùng tên tiếng Việt |
| `unlockAfter` | mục bị khóa cho tới khi người đọc đọc xong chương này. `0` = luôn mở. |
| `order` | thứ tự trong nhóm, số nhỏ đứng trước (mặc định 100) |
| `draft` | `true` = chỉ hiện khi chạy `npm run dev` |
| `bodyEn` | bản tiếng Anh (tùy chọn), các đoạn cách nhau bằng một dòng trống. Thiếu thì giao diện tiếng Anh hiện bản tiếng Việt kèm một dòng ghi chú. |

**Lưu ý về khóa spoiler:** khóa chỉ giúp người đọc **không lỡ mắt** thấy trước. Nội dung mục bị khóa vẫn nằm trong mã HTML của trang, nên ai cố tình xem mã nguồn vẫn đọc được. Đừng đưa lên Codex những bí mật mà em chưa muốn ai biết.

## 5. Thay bản đồ

Thay file `public/maps/the-gioi.svg` bằng bản mới và giữ nguyên tên file. Nên dùng phông có đủ dấu tiếng Việt trong SVG (ví dụ `'Times New Roman', 'Noto Serif', serif`), vì Georgia làm lệch dấu chồng như "ồ", "ễ".

## 5b. Sách nói (nghe chương)

Đầu mỗi chương có nút **Nghe chương**. Trang tự chọn cách phát:

- **Có file thu âm:** phát file đó. Tắt màn hình vẫn phát tiếp, điều khiển được từ màn hình khóa và tai nghe.
- **Chưa có file:** đọc bằng giọng tiếng Việt có sẵn của máy người đọc. Đoạn đang đọc có vạch sáng bên lề, trang tự cuộn (hoặc tự lật) theo. Máy nào không có giọng tiếng Việt thì nút bị mờ đi kèm dòng ghi chú.

Để thêm bản thu cho một chương, đặt file vào `public/audio/`, đặt tên theo số chương có hai chữ số:

```
public/audio/chuong-01.mp3
public/audio/chuong-02.mp3
```

Nhận cả `.mp3`, `.m4a`, `.ogg`. Không phải sửa gì khác: lần build sau, trang chương đó tự dùng file thu âm thay cho giọng máy. Gợi ý: xuất MP3 mono, 64–96 kbps là đủ cho giọng đọc (mỗi phút chưa tới 1 MB). GitHub không nhận file trên 100 MB.

Chỗ đang nghe dở và tốc độ nghe được lưu trong trình duyệt của người đọc, giống chỗ đọc.

### Tạo file đọc tự động bằng Piper

Giọng đọc có sẵn trong trình duyệt máy tính (Chrome, Opera, Brave) thường không có tiếng Việt. Để chương nào cũng nghe được trên mọi trình duyệt, tạo file đọc bằng [Piper](https://github.com/OHF-voice/piper1-gpl). Piper chạy ngay trên máy em, miễn phí, không cần tài khoản.

Lần đầu trên mỗi máy (cần Python 3), lệnh này cài Piper và tải giọng tiếng Việt (khoảng 63 MB) vào thư mục `.tts/`. Thư mục này không lên git:

```powershell
npm run audio:setup
```

Mỗi khi đăng hoặc sửa chương:

```powershell
npm run audio
```

Lệnh trên build trang, rồi đọc từng chương thành `public/audio/chuong-NN.mp3`, kèm `chuong-NN.json` ghi mốc thời gian của từng đoạn. Nhờ file mốc đó, lúc nghe trang vẫn làm sáng đoạn đang đọc và tự cuộn hoặc lật theo. Chương nào chữ không đổi thì giữ file cũ, không đọc lại. Mỗi chương mất khoảng 10–15 phút.

- Chỉ một chương: `npm run audio -- 3`
- Đọc lại dù chữ không đổi: `npm run audio -- 3 --force`

Xong thì commit cả hai file trong `public/audio/` cùng chương. Sau này em tự thu giọng thì chép đè file `.mp3` và **xóa file `.json` cùng tên**, để trang biết đó là bản người thu.

**Ghi nguồn (bắt buộc theo giấy phép):** giọng `vi_VN-vais1000-medium` của Piper được huấn luyện từ bộ dữ liệu VAIS-1000 (CC BY 4.0), tinh chỉnh từ giọng Hi-Fi TTS 92 (CC BY 4.0). Trang đã ghi nguồn ngay cạnh nút **Nghe chương**.

---

## 6. Đưa trang lên mạng

### 6.1 Trước hết: chuẩn bị repo công khai

Cả GitHub Pages lẫn Giscus đều cần một repo GitHub **công khai**, nghĩa là ai cũng xem được mọi file trong đó, kể cả lịch sử các lần sửa. Vì vậy repo chỉ nên chứa **code web và các chương đã đăng**:

- **Không** để tài liệu nội bộ (tóm tắt diễn biến, dàn ý, hồ sơ nhân vật, thế giới, rà soát...) vào thư mục dự án này.
- `.env` (có đường dẫn trên máy em) và `Prompt-Website-Nameless.md` đã nằm trong `.gitignore`, nên Git sẽ bỏ qua.
- **Chương nháp:** file trong `src/content/chapters/` vẫn đọc được trên GitHub dù có `draft: true`. Chỉ `sync` những chương đã sẵn sàng đăng (`npm run sync -- 1-3`), và xóa file nháp trong `src/content/chapters/` trước khi commit.
- Một file đã lỡ đẩy lên GitHub thì xóa đi vẫn còn trong lịch sử. Hãy kiểm tra **trước** khi đẩy lên.

Xem Git sẽ đưa những file nào lên trước khi commit:

```powershell
git status
```

Commit lần đầu (thay nội dung trong ngoặc kép tùy ý):

```powershell
git add .
```

```powershell
git commit -m "Trang đọc truyện, bản đầu tiên"
```

Sau đó tạo một repo **Public** trống trên https://github.com/new (không tick thêm README), rồi nối repo đó với thư mục này và đẩy code lên. Thay `ten-ban` và `ten-repo` bằng tên thật:

```powershell
git branch -M main
```

```powershell
git remote add origin https://github.com/ten-ban/ten-repo.git
```

```powershell
git push -u origin main
```

### 6.2 Cách A: GitHub Pages

Dự án đã có sẵn file `.github/workflows/deploy.yml`. Mỗi lần em đẩy code lên nhánh `main`, GitHub sẽ tự build và đăng trang.

1. Vào repo trên GitHub → **Settings** → **Pages** → mục **Source** chọn **GitHub Actions**.
2. Vào **Settings** → **Secrets and variables** → **Actions** → tab **Variables** → **New repository variable**, thêm:
   - `SITE_URL` = `https://ten-ban.github.io`
   - `BASE_PATH` = `/ten-repo`. Trang sẽ nằm ở `https://ten-ban.github.io/ten-repo/`, và mọi đường dẫn trong trang tự thêm `/ten-repo`. Nếu repo tên đúng là `ten-ban.github.io` thì **không** cần biến này.
3. Đẩy code lên (hoặc vào tab **Actions** → **Deploy lên GitHub Pages** → **Run workflow**). Chờ dấu tích xanh rồi mở địa chỉ trang.

### 6.3 Cách B: Netlify

Dự án đã có sẵn `netlify.toml`, nên Netlify tự biết cách build.

1. Đăng nhập https://app.netlify.com → **Add new site** → **Import an existing project** → chọn GitHub → chọn repo.
2. Netlify tự điền lệnh build `npm run build` và thư mục `dist`. Bấm **Deploy**.
3. Vào **Site configuration** → **Environment variables**, thêm `SITE_URL` là địa chỉ Netlify cấp, ví dụ `https://ten-trang.netlify.app`. Netlify đặt trang ở gốc tên miền nên **không** cần `BASE_PATH`.
4. Mỗi lần em đẩy code lên GitHub, Netlify tự đăng lại.

> Netlify không bắt buộc repo phải công khai. Nhưng nếu muốn có bình luận Giscus thì vẫn cần một repo công khai (xem mục 7).

---

## 7. Bật bình luận Giscus

Cuối mỗi chương có phần bình luận dùng [Giscus](https://giscus.app). Bình luận được lưu trong mục **Discussions** của một repo GitHub, và người đọc cần tài khoản GitHub để viết. Khi chưa cấu hình, trang chỉ hiện dòng "Bình luận sẽ mở khi truyện lên mạng." và không tải gì từ bên ngoài.

Điều kiện bắt buộc:

- Repo phải **công khai** (Public).
- Repo đã **bật Discussions**.
- Repo đã **cài app Giscus**.
- Repo chỉ chứa code web và các chương đã đăng, **không** chứa tài liệu nội bộ (xem mục 6.1).

Các bước:

1. **Bật Discussions:** repo → **Settings** → **General** → kéo xuống **Features** → tick **Discussions**.
2. **Cài app Giscus:** mở https://github.com/apps/giscus → **Install** → chọn **Only select repositories** → chọn đúng repo này.
3. **Chọn chuyên mục:** trong tab **Discussions** của repo, dùng chuyên mục có sẵn **Announcements**, hoặc tạo một chuyên mục mới kiểu *Announcement*. Với kiểu này chỉ em và Giscus tạo được chủ đề mới, người đọc chỉ trả lời.
4. **Lấy mã:** mở https://giscus.app → ô **Repository** gõ `ten-ban/ten-repo` (phải hiện dấu tích xanh) → mục **Discussion Category** chọn chuyên mục ở bước 3. Kéo xuống phần **Enable giscus**, chép bốn giá trị trong đoạn mã:
   - `data-repo` → `PUBLIC_GISCUS_REPO`
   - `data-repo-id` → `PUBLIC_GISCUS_REPO_ID`
   - `data-category` → `PUBLIC_GISCUS_CATEGORY`
   - `data-category-id` → `PUBLIC_GISCUS_CATEGORY_ID`

   Các lựa chọn khác trên giscus.app (cách ghép trang, giao diện...) không cần chỉnh, vì trang đã tự đặt.
5. **Điền bốn giá trị đó:**
   - GitHub Pages: thêm vào **Variables** như mục 6.2.
   - Netlify: thêm vào **Environment variables** như mục 6.3.
   - Muốn thử trên máy: điền vào `.env` rồi chạy lại `npm run dev`.
6. Đẩy code lên hoặc chạy lại bản build. Phần bình luận sẽ hiện ở cuối chương.

Mỗi chương có một chủ đề riêng trên Discussions, tên là `chuong-1`, `chuong-2`... Giao diện tiếng Việt và tiếng Anh dùng **chung** một chủ đề. Chủ đề được tạo tự động khi có người bình luận đầu tiên.

Về quyền riêng tư: khung Giscus chỉ được tải khi người đọc cuộn tới gần phần bình luận (chế độ cuộn) hoặc bấm "Bình luận về chương này" (chế độ lật trang). Đọc truyện mà không xuống phần bình luận thì trình duyệt không kết nối tới giscus.app.

---

## 8. Cấu trúc thư mục

```
scripts/sync.mjs              copy chương từ thư mục bản thảo
scripts/audio.mjs, make_audio.py   tạo sách nói bằng Piper (npm run audio)
src/content/chapters/         các chương (do sync tạo)
src/content/codex/            các mục Codex
src/views/                    bố cục từng loại trang (dùng chung cho tiếng Việt và tiếng Anh)
src/pages/                    địa chỉ các trang; en/ là giao diện tiếng Anh
src/components/               phần dùng chung: bảng tùy chỉnh, bình luận, khóa Codex...
src/i18n/vi.ts, en.ts         toàn bộ chữ trên giao diện, hai thứ tiếng
src/scripts/                  nhớ chỗ đọc, lật trang, lưu cài đặt, nghe chương
src/styles/                   màu, phông chữ, kiểu chữ
public/maps/the-gioi.svg      bản đồ
public/audio/                 sách nói: chuong-01.mp3 (+ chuong-01.json nếu do Piper tạo)
```

Mọi cài đặt và chỗ đọc của người đọc chỉ lưu trong trình duyệt của chính họ (localStorage), không gửi đi đâu.
