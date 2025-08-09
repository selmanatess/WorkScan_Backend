
# API Dokümantasyonu

Bu doküman, proje içerisindeki `/personel` ve `/qr` endpoint'lerinin kullanımı, dönebilecek sonuçlar, anlamları ve gönderilmesi gereken parametreleri özetlemektedir.

---

## Genel Bilgiler

- **Base URL:** `http://localhost:3000`
- **Content-Type:** `application/json`
- **Yetkilendirme:** Token bazlı JWT sistemi kullanılmaktadır. Yetkilendirme gereken endpointlerde `Authorization` header'ında `Bearer <token>` formatında token gönderilmelidir.



---
# Başlarken

## Örnek `.env` Dosyası

```
DATABASE_URL="postgresql://postgres:passw@localhost:5432/dbname"
USER_SECRET=qr_secret
QR_SECRET=user_secret
```

## Veri Tabanı Kurulumu
`.env` dosyası yukarıda verilen yönergelere göre düzenlenir ve terminalde aşağıdaki komut çalıştırılır.
```
npx prisma db push
```


---

# `/personel` Endpointleri

## 1. POST `/personel/login`

### Açıklama:
Personel kullanıcılarının sisteme giriş yapmasını sağlar.

### Gönderilmesi Gerekenler (Request Body):
```json
{
  "usr": "kullanici@mail.com",    // Geçerli e-posta adresi (zorunlu)
  "passw": "şifre1234"             // En az 8 karakterli şifre (zorunlu)
}
````

### Dönebilecek Sonuçlar:

* **200 OK**

  ```json
  {
    "token": "<jwt_token>"
  }
  ```

  Başarılı girişte kullanıcıya JWT token döner.

* **400 Bad Request**

  * Gönderilen verilerde doğrulama hatası var (örneğin, geçersiz e-posta, kısa şifre).
  * Mesaj gönderilmez, sadece status kod dönülür.

* **404 Not Found**

  * Kullanıcı bulunamadı.

* **500 Internal Server Error**

  * Sunucu tarafında beklenmedik hata oluştu.

---

## 2. GET `/personel/logs`

### Açıklama:

Personelin giriş-çıkış loglarını getirir.

### Gereksinimler:

* **Authorization Header:** `Bearer <token>`
* **Request Body:**

  ```json
  {
    "count": 10,    // Kaç kayıt isteniyor (zorunlu)
    "start": 0      // Başlangıç indeksi (zorunlu)
  }
  ```

### Dönebilecek Sonuçlar:

* **200 OK**

  ```json
  [
    {
      "id": "1",
      "personel_id": "123",
      "entrance_time": "2025-08-09T08:00:00Z",
      "exit_time": "2025-08-09T17:00:00Z",
      ...
    },
    ...
  ]
  ```

  Log kayıtları arrayi döner.

* **400 Bad Request**

  * `count` veya `start` eksik.

* **401 Unauthorized**

  * Token header'da yok veya geçersiz.

* **404 Not Found**

  * Token geçersiz veya kullanıcı bulunamadı.

* **500 Internal Server Error**

  * Sunucu hatası.

---

## 3. GET `/personel`

### Açıklama:

Token ile doğrulanan kullanıcının bilgilerini getirir.

### Gereksinimler:

* **Authorization Header:** `Bearer <token>`

### Dönebilecek Sonuçlar:

* **200 OK**

  ```json
  {
    "name": "Ahmet",
    "surname": "Yılmaz",
    "email": "ahmet@mail.com",
    "hire_date": "2023-01-01",
    "position": {
      "title": "Mühendis"
    }
  }
  ```

* **401 Unauthorized**

  * Token eksik veya geçersiz.

* **404 Not Found**

  * Kullanıcı bulunamadı.

* **500 Internal Server Error**

  * Sunucu hatası.

---

# `/qr` Endpointleri

## 1. GET `/qr`

### Açıklama:

Zaman aşımı süresine göre QR kodu oluşturur.

### Gönderilmesi Gerekenler (Request Body):

```json
{
  "timeOut": "30s"  // Opsiyonel, default '30s', desteklenen birimler: s, m, h, d, y (saniye, dakika, saat, gün, yıl)
}
```

### Dönebilecek Sonuçlar:

* **200 OK**

  ```json
  {
    "image": "data:image/png;base64,iVBORw0K...",
    "token": "<jwt_token>",
    "rawData": {
      "code": "uuid-kod",
      "exp": 1691587200000
    }
  }
  ```

  Oluşturulan QR kod görseli Base64 formatında, geçerli JWT token ve ham QR verisi döner.

* **400 Bad Request**

  * `timeOut` formatı hatalı.

---

## 2. POST `/qr/login`

### Açıklama:

QR kod ve JWT token ile personelin giriş-çıkış durumunu (giriş, çıkış veya yok) kaydeder.

### Gereksinimler:

* **Authorization Header:** `Bearer <token>`
* **Request Body:**

```json
{
  "qrToken": "<qr_token>"   // QR kod token'ı (zorunlu)
}
```

### Dönebilecek Sonuçlar:

* **200 OK**

  ```json
  {
    "action": "entrance"  // 'entrance' | 'exit' | 'none' (giriş, çıkış ya da işlem yok)
  }
  ```

* **400 Bad Request**

  * `qrToken` eksik.

* **401 Unauthorized**
  ```json
  {
    "exp": "true" //exp değeri var ise qr token geçersiz
    //exp yok ise user token geçersiz
  }
  ```
  * Token veya QR token geçersiz ya da QR token süresi dolmuş.

* **404 Not Found**

  * Kullanıcı doğrulanamadı.

---

# Notlar

* Tüm endpointlerde istek gövdesi JSON formatında olmalıdır.
* Authorization header şu şekilde olmalıdır:

  ```
  Authorization: Bearer <token>
  ```
* JWT token doğrulama için kullanılan `userSecret` ve `qrSecret` .env dosyasında tanımlanmalıdır.
* Büyük sayı değerleri (BigInt) JSON string olarak gönderilir.


---