/* =====================================================================
   DRAGON BALL SIDE STORY DATA MODEL (src/models/StoryModel.js)
   - Pure lore records, star coordinates, and stage palettes for 1★–7★
   ===================================================================== */
(function (global) {
  'use strict';

  const STORIES = Object.freeze({
    1: {
      name: 'Yi Xing Qiu (Bola Naga Bintang 1)',
      title: 'Bintang Pertama: Awal Mula Legenda Shenron',
      region: 'Lembah Sungai Paozu',
      body: 'Bola Naga Bintang 1 adalah inti pertama yang diciptakan oleh Kami-sama dari sebuah patung naga suci di atas langit. Konon, siapa pun yang pertama kali menyentuh cahayanya akan memulai takdir petualangan besar melintasi lembah, samudra, hingga puncak awan.',
      quote: '“Wah, hangat sekali bola bintang satu ini! Rasanya seperti ada suara naga yang memanggil dari balik sungai!” — Son Goku'
    },
    2: {
      name: 'Er Xing Qiu (Bola Naga Bintang 2)',
      title: 'Bintang Kedua: Rahasia Reruntuhan Kuno',
      region: 'Reruntuhan Kuno Barat',
      body: 'Tersimpan di antara pilar-pilar batu peradaban kuno yang telah berdiri ratusan tahun sebelum kelahiran Goku. Para tetua gunung percaya bola bintang dua ini menjaga keseimbangan antara kekuatan fisik dan ketenangan batin seorang pendekar sejati.',
      quote: '“Kakek Gohan pernah cerita soal reruntuhan ini! Ternyata bola bintang dua bersembunyi di sini selama ini!” — Son Goku'
    },
    3: {
      name: 'San Xing Qiu (Bola Naga Bintang 3)',
      title: 'Bintang Ketiga: Warisan Sang Master Kura-Kura',
      region: 'Pulau Kame House',
      body: 'Terhempas ombak tropis hingga terdampar di pantai pasir putih Pulau Kame House milik Master Roshi. Bola bintang tiga ini menjadi saksi bisu latihan keras para murid aliran Kura-Kura, termasuk jurus legendaris Kamehameha yang mengguncang samudra.',
      quote: '“Hehe! Bau laut di Pulau Kame House selalu bikin lapar! Master Roshi pasti kaget aku menemukan bola bintang tiga di sini!” — Son Goku'
    },
    4: {
      name: 'Si Xing Qiu (Bola Naga Bintang 4)',
      title: 'Bintang Keempat: Kenangan Abadi Kakek Gohan',
      region: 'Kuil Rumah Gunung Paozu',
      body: 'Inilah Bola Naga paling berharga di hati Goku—peninggalan satu-satunya dari mendiang Kakek Gohan yang membesarkannya dengan penuh kasih di Gunung Paozu. Bagi Goku, bola bintang empat bukan sekadar pusaka pengabul permintaan, melainkan jiwa sang Kakek sendiri.',
      quote: '“Kakek! Aku sudah menemukanmu lagi! Aku janji akan menjagamu baik-baik dan terus berlatih jadi lebih kuat!” — Son Goku'
    },
    5: {
      name: 'Wu Xing Qiu (Bola Naga Bintang 5)',
      title: 'Bintang Kelima: Ujian Puncak Tebing Karst',
      region: 'Puncak Pilar Karst Barat',
      body: 'Bertengger tinggi di puncak tebing karst curam yang hanya bisa dicapai oleh mereka yang menguasai lompatan Tongkat Nyoi-bo atau tunggangan Awan Kinton. Bola bintang lima melambangkan tekad baja yang pantang menyerah meski diterpa angin pegunungan.',
      quote: '“Fiuuh, tinggi banget! Untung ada Awan Kinton dan Tongkat Nyoi-bo—pemandangan dari atas sini keren banget!” — Son Goku'
    },
    6: {
      name: 'Liu Xing Qiu (Bola Naga Bintang 6)',
      title: 'Bintang Keenam: Bisikan Kelopak Sakura Utara',
      region: 'Taman Sakura Utara',
      body: 'Tersembunyi di dataran tinggi yang diselimuti kelopak bunga sakura yang terus berguguran sepanjang musim. Legenda mengatakan bola bintang enam hanya menampakkan kilau terangnya kepada jiwa yang murni dan berhati tulus, sama seperti syarat menaiki Awan Kinton.',
      quote: '“Kelopak bunganya wangi dan indah sekali! Bola bintang enam ini berkilau cocok banget sama warna langit!” — Son Goku'
    },
    7: {
      name: 'Qi Xing Qiu (Bola Naga Bintang 7)',
      title: 'Bintang Ketujuh: Berkah Puncak Menara Suci Karin',
      region: 'Puncak Menara Karin (Korin)',
      body: 'Bola terakhir yang dijaga di menara suci menembus awan tempat Master Karin meracik Kacang Senzu dan Air Suci. Dengan terkumpulnya bintang ketujuh, ketujuh resonansi Bola Naga akhirnya menyatu—menggelapkan langit dunia untuk memanggil Sang Dewa Naga, Shenron!',
      quote: '“Yatta!! Ketujuh Bola Naga akhirnya lengkap! Ayo kita panggil Dewa Naga Shenron sekarang juga!” — Son Goku'
    }
  });

  const STAR_COORDS = Object.freeze({
    1: [[0, 0]],
    2: [[-9, 0], [9, 0]],
    3: [[0, -9], [-9, 7], [9, 7]],
    4: [[-8, -8], [8, -8], [-8, 8], [8, 8]],
    5: [[0, 0], [-10, -8], [10, -8], [-8, 10], [8, 10]],
    6: [[0, 0], [0, -12], [11, -6], [11, 6], [0, 12], [-11, 6]],
    7: [[0, 0], [0, -12], [11, -6], [11, 6], [0, 12], [-11, 6], [-11, -6]]
  });

  const BG_PALETTES = Object.freeze({
    1: ['#0d2e5c', '#1c78c0', '#63c5ff'],
    2: ['#1e1b2e', '#463358', '#a0724c'],
    3: ['#0e4b7a', '#ff7b54', '#ffd166'],
    4: ['#241332', '#7a3b48', '#f4a261'],
    5: ['#12263a', '#2b5876', '#8ecae6'],
    6: ['#2b173a', '#9d4edd', '#ffafcc'],
    7: ['#071e1a', '#0f4c3a', '#2ec4b6']
  });

  const StoryModel = {
    stories: STORIES,
    starCoords: STAR_COORDS,
    bgPalettes: BG_PALETTES,
    activeBallId: null,

    getStory(ballId) {
      return this.stories[ballId] || null;
    },

    getStarCoords(ballId) {
      return this.starCoords[ballId] || this.starCoords[1];
    },

    getPalette(ballId) {
      return this.bgPalettes[ballId] || this.bgPalettes[1];
    }
  };

  global.Game.Models.StoryModel = StoryModel;
})(window);
