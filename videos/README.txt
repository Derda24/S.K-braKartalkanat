Hero alanındaki üç dairesel videonun MP4 dosyaları bu klasördedir:
  hero-1.mp4  →  “Danışan görüşmesi”
  hero-2.mp4  →  “Terapi odasında destek”
  hero-3.mp4  →  “Terapi odasında danışmanlık”

--- Seçilen Pexels klipleri (sitede kullanılacak kaynak) ---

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

A) Otomatik (önerilen): Proje kökünde .env dosyasına ücretsiz Pexels API anahtarınızı yazın:
     PEXELS_API_KEY=xxxxxxxx
   Ardından:
     npm run fetch-hero-videos
   Bu komut üç dosyayı videos/ klasörüne indirir.

B) Manuel: Her bağlantıdan “Ücretsiz indir” ile MP4 indirip sırasıyla
   hero-1.mp4, hero-2.mp4, hero-3.mp4 olarak bu klasöre kaydedin (dosya adlarını aynı tutun).

Kendi çekimlerinizle değiştirmek için yine aynı dosya adlarını kullanmanız yeterlidir.
Dikey (portre) klipler daire içinde object-fit: cover ile kırpılır; tercihen en az 720p.
