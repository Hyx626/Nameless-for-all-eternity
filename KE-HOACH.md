# Kế hoạch website "Vĩnh Kiếp Vô Danh" (bản chờ duyệt)

## 1. Ý tưởng chủ đạo

**Một hồ sơ cũ để quên trên mặt hồ đóng băng.** Trang gần như trống. Chữ nằm thấp, phía trên là khoảng tối lớn. Chi tiết đáng nhớ duy nhất là **vết nứt băng**: một nét mảnh màu xanh băng xuất hiện ở trang chủ và ở mỗi lần ngắt cảnh. Mọi thứ khác đều im.

Những điều cố ý tránh: chữ phát sáng, gradient, thẻ bo góc có bóng đổ, nhãn VIẾT HOA giãn chữ, mũi tên "→" sau nút, chuỗi meta "A · B · C", chuyển động bật lên khi cuộn.

## 2. Bảng màu

| Tên | Hex | Dùng cho | Tương phản trên nền |
|---|---|---|---|
| Than | `#1A1714` | Nền mặc định | n/a |
| Than nổi | `#221E1A` | Bảng cài đặt, thẻ cảnh báo | n/a |
| Xương | `#D9CFBE` | Chữ thân bài | 11.6 : 1 |
| Tro | `#9C9283` | Chữ phụ, nhãn | 5.8 : 1 |
| Băng | `#8FA3AD` | Viền, hover, vòng focus, vết nứt | 6.8 : 1 |
| Máu khô | `#7A2620` | Mảng trang trí rất nhỏ | không dùng cho chữ |
| Máu nét | `#A8463C` | Thanh tiến độ, dấu đồng hồ cát, dấu "đã đọc" | 3.7 : 1 (đạt mức cho đồ họa) |

Hai nền phụ trong bảng cài đặt:
- **Nâu giấy cũ:** nền `#E6DAC1`, chữ `#33281D` (10.4 : 1), chữ phụ `#6B5A45` (4.8 : 1)
- **Sáng:** nền `#ECEBE7`, chữ `#1F1C19` (14.2 : 1), chữ phụ `#5E5850` (5.9 : 1)

Ở hai nền sáng, đỏ máu khô `#8E2F26` đủ đậm để dùng cho cả chữ (5.9–6.8 : 1).

## 3. Phông chữ (tự host qua gói Fontsource, đều có bộ ký tự tiếng Việt)

- **Tiêu đề: Grenze.** Serif chân nêm, mang dáng chữ chép tay thời trung cổ nhưng không phải chữ gothic. Lạnh và cổ mà không sáo. Dùng cho tựa truyện và tên chương.
- **Thân bài: Literata.** Được thiết kế cho đọc sách dài trên màn hình. Cỡ 19px trên điện thoại, 20px trên máy tính; dòng 1.72; mỗi dòng 34em (khoảng 66 ký tự).
- **Tùy chọn không chân: Be Vietnam Pro.** Phông thiết kế riêng cho tiếng Việt.

Mẫu thật đã dựng ở `_mau/index.html`. Câu kiểm tra dấu hiện đủ.

## 4. Cấu trúc thư mục

```
C:\Nameless_for_all_eternity\
├─ .env                  đường dẫn thư mục bản thảo (không commit)
├─ .env.example
├─ scripts/sync.mjs      chỉ đọc Chuong_*.md trong thư mục bản thảo
├─ public/maps/the-gioi.svg
├─ src/
│  ├─ content/
│  │  ├─ chapters/       chuong-01.md …
│  │  └─ codex/          nhan-vat/ · dia-danh/ · luat/
│  ├─ content.config.ts  khai báo schema chương và codex
│  ├─ i18n/vi.ts, en.ts
│  ├─ layouts/Base.astro
│  ├─ components/        SceneBreak, ProgressBar, ReaderSettings,
│  │                     ContentWarning, Giscus, LangSwitch …
│  ├─ scripts/           JS thuần: settings, resume, spoiler-lock
│  ├─ styles/            tokens.css, prose.css
│  └─ pages/             index, muc-luc, chuong/[n], codex/…, ban-do
└─ README.md
```

Frontmatter mỗi chương: `number`, `titleVi`, `titleEn` (trống), `draft` (mặc định `true`), `warnings` (trống). Không có `arc`, không có thời gian đọc.

## 5. Bố cục

**Trang chủ.** Căn trái. Khoảng trống lớn ở trên. Một vết nứt băng mảnh chạy từ mép trên xuống, dừng ngay trên tựa truyện.

```
┌───────────────────────────────┐
│                     [VI | EN] │
│        ╲                      │
│         ╲_                    │
│           ╲  (vết nứt băng)   │
│            ╲                  │
│                               │
│  Vĩnh Kiếp                    │
│  Vô Danh                      │
│  Nameless for All Eternity    │
│                               │
│  [ Bắt đầu đọc ]              │  hoặc "Đọc tiếp: Chương N"
│  Mục lục   Codex   Bản đồ     │
└───────────────────────────────┘
```

**Mục lục.** Danh sách phẳng. Số chương in bằng Grenze, viết số bình thường, không viết dạng 01/02. Chương đã đọc có một dấu nhỏ màu máu nét, kèm chữ cho trình đọc màn hình. Chương nháp có nhãn "Nháp" (chỉ hiện khi chạy dev).

**Trang đọc chương.** Gần như không có khung giao diện, chỉ còn chữ.

```
▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ ← thanh tiến độ 2px, máu nét
  ‹ Mục lục            Aa      ← nút mở bảng cài đặt
  
  Chương 1
  Mặt Hồ                       (Grenze)

  [thẻ cảnh báo nội dung, có thể đóng]

  Lưỡi bào đang đi được nửa thanh gỗ…
  …
            ─╱╲─               ← ngắt cảnh nhỏ (---): vết nứt băng
  …
             ⧗                 ← ngắt phần lớn (* * *): đồng hồ cát
  …
  ‹ Chương trước    Chương sau ›
  [bình luận Giscus]
```

Trên điện thoại, nút cài đặt "Aa" nằm ở góc dưới bên phải để ngón cái với tới. Bảng cài đặt trượt lên từ dưới.

**Nhớ chỗ đọc.** Lưu số thứ tự đoạn văn. Khi quay lại, hiện một thanh nhỏ ở dưới: "Bạn đọc tới đoạn 42. Đọc tiếp?" kèm hai nút "Đọc tiếp" và "Từ đầu".

## 6. Chuyển động

Chỉ dùng fade chậm (250–400ms) khi mở hoặc đóng bảng cài đặt và thẻ cảnh báo. Không có hiệu ứng khi cuộn trang. Tắt toàn bộ khi người dùng bật `prefers-reduced-motion`.

## 7. Bảng chữ giao diện (vi / en)

| Chỗ | Tiếng Việt | English |
|---|---|---|
| Nút đọc lần đầu | Bắt đầu đọc | Start reading |
| Nút đọc tiếp | Đọc tiếp: Chương {n} | Continue: Chapter {n} |
| Menu | Mục lục · Codex · Bản đồ | Contents · Codex · Map |
| Chương trước/sau | Chương trước / Chương sau | Previous / Next |
| Nhãn nháp | Nháp | Draft |
| Dấu đã đọc (cho trình đọc màn hình) | Đã đọc | Read |
| Hỏi nhảy chỗ cũ | Bạn dừng ở đoạn {p}. Đọc tiếp từ đó? | You stopped at paragraph {p}. Continue from there? |
| Hai nút trả lời | Đọc tiếp / Từ đầu | Continue / From the start |
| Thẻ cảnh báo | Chương này có: {danh sách} | This chapter contains: {list} |
| Nút đóng cảnh báo | Tôi hiểu, vào truyện | Understood, begin |
| Cài đặt | Cỡ chữ · Phông · Nền · Độ rộng cột | Text size · Font · Background · Column width |
| Phông | Có chân / Không chân | Serif / Sans |
| Nền | Tối / Giấy cũ / Sáng | Dark / Old paper / Light |
| Độ rộng | Hẹp / Vừa / Rộng | Narrow / Medium / Wide |
| Codex bị khóa | Đọc tới chương {n} để mở. | Read to chapter {n} to unlock. |
| Công tắc mốc | Tôi đã đọc tới chương ___ | I have read up to chapter ___ |
| Codex trống | Chưa có mục nào. | Nothing recorded yet. |
| Mục lục trống | Chưa có chương nào được công bố. | No chapters published yet. |
| Bản đồ | Bản đồ thế giới | Map of the world |
| Bình luận chưa mở | Bình luận sẽ mở khi truyện lên mạng. | Comments open once the story is online. |
| Ghi chú tiếng Anh | (không hiện) | This chapter is in Vietnamese. |
| Trang 404 | Không có gì ở đây. Về mục lục. | Nothing here. Back to contents. |
| Đổi ngôn ngữ | English | Tiếng Việt |
