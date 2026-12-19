# Stack404 — Learn. Explain. Give Back.

- **Takım Numarası:** Group 3
- **Takım Üyeleri:** Özge AYGÜL, Nisa TOPÇU, Kübra ALTUĞ
- **Canlı Uygulama URL:** http://group3.gdgoncampusyu.com
- **Sunum / Slayt Linki (varsa):** —

## Test / Demo Hesabı

Giriş gerekmiyor.

## Problem ve Çözüm

Bilgisayar mühendisliği öğrencileri derslerin önemli bir kısmını ChatGPT sohbetleriyle öğreniyor; ancak bu bilgi
dağınık, aranamaz ve sınav döneminde kayboluyor. stack404, ChatGPT export'unu içe aktarıp sohbetleri derslere ve
konulara otomatik ayırır, aranabilir hale getirir, sınava hazır notlara (Notion senkronlu) dönüştürür ve öğrencinin
konuyu agent'a geri anlatarak (Feynman tekniği) eksiklerini tespit etmesini sağlar.

**Özellikler:** Import (ChatGPT export .zip/.json ile otomatik ders/konu sınıflandırma; syllabus PDF/görselinden ders, konu ve sınav/ödev tarihlerini çıkarma) · Akıllı arama · Smart Notes + Notion sync ·
Learning Studio (Listen / Teach / Solve) · Sınav takvimi ve uyarı · Agent Activity paneli ·
Give Back (açıkça demo olarak işaretli sosyal etki modeli; gerçek ödeme yok).

## Agentic Mimari

Tek bir orkestratör agent, Zod ile doğrulanan araçlarla sınırlı bir karar döngüsü (`MAX_STEPS = 5`) çalıştırır.
LLM her adımda JSON bir aksiyon döndürür; aksiyonu **uygulama** çalıştırır, sonucu bir sonraki adıma geri besler ve
her aksiyonu `AgentAction` kaydı olarak veritabanına yazar. Activity paneli yalnızca gerçekten tamamlanmış aksiyonları gösterir.

- **Kullanılan LLM Sağlayıcı / Model:** Anthropic Messages API — `claude-haiku-5-5` (`LLM_MODEL` ile değiştirilebilir)
- **Agent Araçları (Tools):**
  - `search_history` — öğrencinin kendi geçmiş sohbetlerinde arama (bağlam / RAG benzeri grounding)
  - `log_misconception` — anlatım sırasında tespit edilen yanlış anlamayı kanıtıyla kaydeder
  - `add_study_plan_item` — eksik konu için çalışma planına madde ekler
  - `respond` — döngüyü bitirip kullanıcıya yanıt verir
  - Ek olarak: içe aktarmada sohbet sınıflandırma, not üretimi ve Notion API'ye yazma
- **Çok Adımlı Akış:**
  1. Kullanıcı Studio'da bir mesaj gönderir (Listen / Teach / Solve modu).
  2. Agent gerekirse `search_history` ile kullanıcının geçmişini çağırır, yanlış anlamaları `log_misconception` ile kaydeder,
     `add_study_plan_item` ile plana ekler — her adımın sonucu bir sonraki karara girdi olur.
  3. Aksiyonlar şema ile doğrulanır, veritabanına yazılır ve `respond` ile sonuç kullanıcıya sunulur.

```
UI (Next.js) -> API Route -> Agent döngüsü (LLM + Zod) -> Tools -> SQLite (Prisma) / Notion API
```

Tüm AI çıktıları çalışma anında üretilir; sabitlenmiş yanıt yoktur. Agent para harcayamaz, sipariş veremez.

## Teknoloji Yığını ve Sunucu Yayını

- **Frontend:** Next.js 15 (App Router), React 19, Tailwind CSS v4, Lucide icons
- **Backend:** Next.js API Routes (TypeScript), Zod
- **Veritabanı:** SQLite + Prisma (Docker volume'da kalıcı)
- **Deploy Yöntemi:** Docker Compose (`app` + `nginx` reverse proxy) — adım adım: [DEPLOYMENT.md](DEPLOYMENT.md)
- **Kullanılan Hazır Template / Starter / MCP (varsa):** Hazır şablon kullanılmadı. Resmi Notion SDK (`@notionhq/client`), Claude Code ile geliştirildi.

```
Tarayıcı -> nginx :80 -> Next.js :3000 -> SQLite (volume) / Anthropic API / Notion API
```

## Kurulum ve Çalıştırma (Lokal)

1. `.env.example` dosyasını `.env` olarak kopyalayıp gerekli anahtarları girin:

   | Değişken | Açıklama |
   |---|---|
   | `DATABASE_URL` | `file:./dev.db` (SQLite) |
   | `ANTHROPIC_API_KEY` | LLM API anahtarı |
   | `LLM_MODEL` | Model adı (varsayılan `claude-haiku-5-5`) |
   | `NOTION_TOKEN` | Notion integration token (opsiyonel) |
   | `NOTION_PARENT_PAGE_ID` | Integration'ın davet edildiği Notion sayfası (opsiyonel) |

2. Bağımlılıkları yükleyin ve uygulamayı başlatın:
   - `npm install`
   - `npx prisma db push`
   - `npm run dev`

Anahtarları doğrulamak için: `npx tsx scripts/smoke.ts`. Docker ile: `docker compose up -d --build` → http://localhost

## Bilinen Kısıtlar

- Tek kullanıcılı MVP (giriş yok) — hackathon demosu için tasarlandı.
- Notion senkronu yeniden senkronda sayfa içeriğini değiştirir (blok düzeyinde diff kapsam dışı).
- Akıllı arama sorgu başına en son 200 sohbeti sıralar.
- Import varsayılan olarak ilk 40 sohbeti sınıflandırır.
- Give Back sayfasındaki üyelik fiyatları ve yemek kredileri demo simülasyonudur; gerçek ödeme veya sipariş yoktur.
