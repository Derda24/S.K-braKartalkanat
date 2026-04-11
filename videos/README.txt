Hero alanındaki üç dairesel videonun MP4 dosyaları bu klasördedir (sıra ile eşleşir):
  videos(1).mp4  →  “Danışan görüşmesi”
  videos(2).mp4  →  “Terapi odasında destek”
  videos(3).mp4  →  “Terapi odasında danışmanlık”

Dosya adları küçük harfle “videos” kullanın (Linux sunucuda büyük/küçük harf duyarlıdır).

--- Seçilen Pexels klipleri (referans) ---

1) Danışan görüşmesi — Video ID 5330646
   https://www.pexels.com/tr-tr/video/adam-insanlar-saglik-konusmak-5330646/
   https://www.pexels.com/video/5330646/

2) Terapi odasında destek — Video ID 10373920
   https://www.pexels.com/tr-tr/video/kadin-iletisim-konusmak-kanepe-10373920/
   https://www.pexels.com/video/10373920/

3) Terapi odasında danışmanlık — Video ID 8061093
   https://www.pexels.com/tr-tr/video/yazmak-oturmak-kanepe-ebeveynler-8061093/
   https://www.pexels.com/video/8061093/

Lisans: https://www.pexels.com/license/

--- Nasıl güncellenir? ---

A) Otomatik: .env içine PEXELS_API_KEY ekleyip proje kökünde:
     npm run fetch-hero-videos

B) Manuel: Pexels’ten indirdiğiniz üç dosyayı bu klasöre şu adlarla kaydedin:
     videos(1).mp4  videos(2).mp4  videos(3).mp4

Kendi çekimlerinizle değiştirmek için yine aynı üç dosya adını kullanın.
Dikey (portre) klipler daire içinde object-fit: cover ile kırpılır; tercihen en az 720p.
