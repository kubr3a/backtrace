# Deployment Rehberi (VM + Docker Compose + Nginx)

Bu rehber, uygulamayı organizasyonun verdiği sunucuya (VM) sıfırdan kurmak için adım adım yazıldı.
Daha önce hiç sunucu kullanmamış biri için hazırlandı: komutları sırayla kopyala-yapıştır yapman yeterli.

## Mimari

```
Tarayıcı ──HTTP :80──▶ nginx (container) ──▶ app: Next.js :3000 (container) ──▶ SQLite (Docker volume: app-data)
                                                      │
                                                      ├──▶ Anthropic API (LLM)
                                                      └──▶ Notion API (opsiyonel)
```

Sunucuda çalışan bileşenler:

| Bileşen | Ne işe yarar | Nerede tanımlı |
|---|---|---|
| **Docker + Docker Compose** | Uygulamayı ve Nginx'i container olarak çalıştırır | Sunucuya kurulur (Adım 2) |
| **app** | Next.js uygulaması (UI + API + agent). Açılışta `prisma db push` ile tabloları oluşturur | `Dockerfile` |
| **nginx** | 80 portunu dinler, istekleri uygulamaya iletir; upload limiti, timeout ve güvenlik header'ları | `nginx/default.conf` |
| **Veritabanı (SQLite)** | Tek dosyalık veritabanı, `app-data` volume'unda kalıcı tutulur. Ayrı bir DB sunucusu gerekmez | `docker-compose.yml` |

Sunucuya ayrıca Node.js, Nginx veya veritabanı kurmana **gerek yok**; hepsi Docker içinde.

---

## 0. Başlamadan önce elinde olması gerekenler

- Organizasyonun özelden gönderdiği **sunucu IP adresi**, **kullanıcı adı** ve **şifre**
- **Takım numaran** (`group1` … `group13`). Aşağıda `groupX` yazan her yeri kendi numaranla değiştir.
- GitHub reposunun **public** olması (kurallar gereği 19:00'da zaten public olmalı; şimdiden public yaparsan sunucuda şifresiz `git clone` yapabilirsin).
- `ANTHROPIC_API_KEY` (sponsorun verdiği LLM API anahtarı). Notion kullanacaksanız `NOTION_TOKEN` ve `NOTION_PARENT_PAGE_ID`.

## 1. Sunucuya bağlan (SSH)

Windows'ta **PowerShell**'i aç ve yaz (`KULLANICI` ve `IP` yerine sana verilenleri koy):

```powershell
ssh KULLANICI@IP
```

- İlk bağlantıda `Are you sure you want to continue connecting (yes/no)?` sorulur → `yes` yaz, Enter.
- Şifre sorulduğunda yaz ve Enter'a bas. **Yazarken ekranda hiçbir şey görünmez**, bu normaldir.
- Komut satırı `KULLANICI@sunucu-adi:~$` gibi görünüyorsa artık sunucunun içindesin. Bundan sonraki tüm komutlar sunucuda çalışır.

> Bağlantıdan çıkmak için `exit` yazman yeterli. Container'lar arka planda çalışmaya devam eder.

## 2. Docker'ı kur

Önce sistemi güncelle:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl
```

Docker'ın resmi kurulum betiği ile Docker + Docker Compose'u kur:

```bash
curl -fsSL https://get.docker.com | sudo sh
```

Her komutun başına `sudo` yazmamak için kullanıcını `docker` grubuna ekle, sonra **çıkıp tekrar bağlan**:

```bash
sudo usermod -aG docker $USER
exit
```

```powershell
ssh KULLANICI@IP
```

Kurulumu doğrula (ikisi de versiyon yazmalı):

```bash
docker --version
docker compose version
```

Docker'ın sunucu yeniden başladığında otomatik açılmasını sağla:

```bash
sudo systemctl enable --now docker
```

### 80 portu dolu mu?

Bazı VM'lerde hazır bir Nginx/Apache kurulu gelir ve 80 portunu tutar. Kontrol et:

```bash
sudo ss -tlnp | grep ':80 '
```

Çıktı boşsa sorun yok. Bir şey çıkarsa (ör. `nginx` veya `apache2`), onu durdur ve devre dışı bırak:

```bash
sudo systemctl disable --now nginx apache2 2>/dev/null
```

## 3. Firewall (temel güvenlik)

Sadece SSH (22) ve HTTP (80) portlarını aç. **Sırası önemli: önce SSH'a izin ver**, yoksa bağlantın kopabilir.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw --force enable
sudo ufw status
```

Uygulamanın 3000 portu dışarıya açık değildir; sadece Nginx üzerinden erişilir.

## 4. Kodu sunucuya çek

```bash
cd ~
git clone https://github.com/kubr3a/backtrace.git
cd backtrace
```

> Repo henüz private ise `git clone` kullanıcı adı/şifre ister. En kolayı repoyu GitHub'da public yapmak
> (Settings → General → Danger Zone → Change visibility).

## 5. `.env` dosyasını oluştur

API anahtarları GitHub'a gönderilmez, sunucuda elle oluşturulur:

```bash
cp .env.example .env
nano .env
```

`nano` bir terminal metin editörüdür. Ok tuşlarıyla gezin ve değerleri doldur:

```env
ANTHROPIC_API_KEY="sk-ant-..."
LLM_MODEL="claude-haiku-5-5"
NOTION_TOKEN=""
NOTION_PARENT_PAGE_ID=""
```

- `DATABASE_URL` satırını değiştirmene gerek yok; `docker-compose.yml` sunucuda bunu kalıcı volume'daki dosyayla ezer.
- Kaydetmek için **Ctrl+O**, sonra **Enter**. Çıkmak için **Ctrl+X**.

Dosyayı sadece senin okuyabileceğin hale getir:

```bash
chmod 600 .env
```

## 6. Uygulamayı başlat

```bash
docker compose up -d --build
```

- İlk build birkaç dakika sürer (bağımlılıklar indirilir, Next.js derlenir).
- `-d` arka planda çalıştırır; SSH'tan çıksan da uygulama açık kalır.
- `restart: unless-stopped` sayesinde sunucu yeniden başlarsa container'lar da otomatik açılır.

## 7. Çalıştığını kontrol et

```bash
docker compose ps
```

`app` ve `nginx` satırlarında `STATUS` kısmı `Up` olmalı.

```bash
docker compose logs -f app
```

Son satırlarda `Your database is now in sync` ve `Ready` görmelisin. Log izlemeden çıkmak için **Ctrl+C** (uygulamayı durdurmaz).

Sunucunun içinden test:

```bash
curl -I http://localhost
```

`HTTP/1.1 200 OK` dönmeli. Son olarak tarayıcıdan aç:

**http://groupX.gdgoncampusyu.com**

LLM ve Notion anahtarlarının çalıştığını doğrulamak için:

```bash
docker compose exec app npx tsx scripts/smoke.ts
```

## 8. Kodu güncelleme (yeni commit sonrası)

Bilgisayarında `git push` yaptıktan sonra sunucuda:

```bash
cd ~/backtrace
git pull
docker compose up -d --build
```

Veritabanı volume'da durduğu için yeniden build verileri silmez. Şemada (`prisma/schema.prisma`) değişiklik
varsa container açılırken `prisma db push` otomatik uygular.

## 9. Sık kullanılan komutlar

| Ne yapmak istiyorsun | Komut |
|---|---|
| Durumu gör | `docker compose ps` |
| Uygulama logları | `docker compose logs -f app` |
| Nginx logları | `docker compose logs -f nginx` |
| Yeniden başlat | `docker compose restart` |
| Durdur | `docker compose down` |
| Başlat | `docker compose up -d` |
| `.env` değiştikten sonra | `docker compose up -d --force-recreate app` |
| Veritabanı yedeği al | `docker compose cp app:/app/data/backtrace.db ./backup.db` |
| Container içinde shell aç | `docker compose exec app sh` |

> **Dikkat:** `docker compose down -v` volume'u, yani **veritabanını siler**. `-v` kullanma.

## 10. Sorun giderme

| Belirti | Olası sebep / çözüm |
|---|---|
| Tarayıcıda site açılmıyor (zaman aşımı) | `sudo ufw status` ile 80 açık mı bak. `docker compose ps` ile nginx `Up` mı bak. |
| `502 Bad Gateway` | Uygulama henüz açılmadı veya çöktü. `docker compose logs app` ile hatayı oku. |
| `Bind for 0.0.0.0:80 failed: port is already allocated` | 80 portunu başka bir servis tutuyor → Adım 2'deki "80 portu dolu mu?" kısmı. |
| `permission denied ... docker.sock` | `docker` grubuna eklendikten sonra çıkıp tekrar bağlanmadın (Adım 2). |
| Uygulamada "LLM API is not configured" | `.env` içinde `ANTHROPIC_API_KEY` boş. Düzelt, sonra `docker compose up -d --force-recreate app`. |
| `LLM request failed (401/403)` | API anahtarı hatalı veya limiti doldu → organizasyona bildir. |
| Büyük `conversations.json` yüklerken `413` | Nginx limiti 100 MB. Gerekirse `nginx/default.conf` içindeki `client_max_body_size` değerini artır, `docker compose restart nginx`. |
| Build sırasında `no space left on device` | `docker system prune -f` ile eski imajları temizle (volume'lara dokunmaz). |

## 11. Teslim öncesi kontrol listesi (18:30)

- [ ] `http://groupX.gdgoncampusyu.com` başka bir cihazdan / mobil veriden açılıyor
- [ ] Import, Studio ve not oluşturma canlıda gerçek LLM yanıtıyla çalışıyor
- [ ] `docker compose ps` → iki servis de `Up`
- [ ] GitHub reposu **public**, `.env` repoda **yok** (`git ls-files | grep .env` sadece `.env.example` göstermeli)
- [ ] `README.md` içindeki takım numarası, üyeler ve canlı URL doldurulmuş
- [ ] 19:00'dan sonra sunucuda `git pull` / yeniden build yapma (code freeze)
