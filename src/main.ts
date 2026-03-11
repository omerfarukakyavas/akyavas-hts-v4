import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { bootstrapApplication } from '@angular/platform-browser';

// --- TASARIM (TAILWIND CSS) YÜKLEYİCİ ---
if (!document.getElementById('tailwind-cdn')) {
  const tailwindScript = document.createElement('script');
  tailwindScript.id = 'tailwind-cdn';
  tailwindScript.src = 'https://cdn.tailwindcss.com';
  document.head.appendChild(tailwindScript);
}

// Firebase Imports
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, User, signInWithCustomToken, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';

// --- SİZİN FIREBASE AYARLARINIZ ---
const KENDI_FIREBASE_AYARLARIM = {
  apiKey: "AIzaSyBVq3Hvr_3g2giEu7zPnEDKgkWKaBrzsBY",
  authDomain: "akyavas-hts.firebaseapp.com",
  projectId: "akyavas-hts",
  storageBucket: "akyavas-hts.firebasestorage.app",
  messagingSenderId: "245455357063",
  appId: "1:245455357063:web:b3d296b985695094266422"
};

const appId = 'akyavas-hts';

declare const __firebase_config: any;
declare const __initial_auth_token: any;

const getFirebaseConfig = () => {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    return JSON.parse(__firebase_config);
  }
  return KENDI_FIREBASE_AYARLARIM;
};

// --- VERİ MODELLERİ ---
interface FinansalIslem { id: number; tarih: string; tur: 'Vekalet Ücreti' | 'Masraf Avansı (Giriş)' | 'Masraf Harcaması (Çıkış)'; tutar: number; aciklama: string; }
interface EvrakBaglantisi { id: number; isim: string; url: string; tarih: string; }
interface DavaDosyasi { id: number; dosyaNo: string; muvekkil: string; muvekkilId?: number; karsiTaraf: string; mahkeme: string; konu: string; durum: 'Derdest' | 'Kapalı' | 'İstinaf/Temyiz'; istinafMahkemesi?: string; durusmaTarihi?: string; notlar?: string; vekaletUcreti?: number; finansalIslemler?: FinansalIslem[]; evraklar?: EvrakBaglantisi[]; }
interface Muvekkil { 
  id: number; 
  adSoyad: string; 
  tcKimlik: string; 
  telefon: string; 
  eposta: string; 
  adres: string; 
  bankaBilgileri: string; 
}

type SayfaTipi = 'davalar' | 'muvekkiller' | 'ajanda' | 'detay';
type DetaySekmesi = 'notlar' | 'evraklar';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- 1. YÜKLEME EKRANI -->
    @if (!authInitialized) {
      <div class="flex h-screen w-screen items-center justify-center bg-slate-900 text-white flex-col gap-4 font-sans">
         <div class="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
         <h2 class="text-xl font-bold tracking-widest uppercase italic">Akyavaş HTS</h2>
         <p class="text-slate-400 text-sm animate-pulse">Sisteme bağlanılıyor...</p>
      </div>
    } 
    
    <!-- 2. PROFESYONEL GİRİŞ / KAYIT EKRANI -->
    @else if (!user) {
      <div class="flex h-screen w-screen items-center justify-center bg-slate-900 font-sans p-4 relative overflow-hidden">
        
        <!-- Arka Plan Süslemeleri -->
        <div class="absolute top-[-10%] left-[-10%] w-[30rem] h-[30rem] bg-blue-600/20 rounded-full blur-3xl pointer-events-none"></div>
        <div class="absolute bottom-[-10%] right-[-10%] w-[30rem] h-[30rem] bg-indigo-600/20 rounded-full blur-3xl pointer-events-none"></div>

        <!-- Giriş Formu Kutusu -->
        <div class="bg-white rounded-[2rem] shadow-2xl w-full max-w-md p-10 z-10 relative animate-fade-in-up">
          
          <div class="flex flex-col items-center mb-8">
             <div class="w-16 h-16 bg-slate-900 rounded-2xl text-white flex items-center justify-center mb-4 shadow-lg shadow-slate-900/30">
                <svg viewBox="0 0 100 100" fill="currentColor" class="w-10 h-10">
                  <polygon points="45,5 51,5 36,45 30,45" />
                  <polygon points="28,52 34,52 14,95 8,95" />
                  <polygon points="53,5 59,5 78,50 71,53" />
                  <polygon points="51,56 83,68 78,80 46,68" />
                  <polygon points="60,70 65,72 50,105 45,103" />
                  <rect x="65" y="85" width="25" height="2" />
                  <rect x="62" y="89" width="31" height="2" />
                  <rect x="59" y="93" width="37" height="3" />
                </svg>
             </div>
             <h2 class="text-2xl font-black text-slate-800 uppercase tracking-widest">Akyavaş</h2>
             <p class="text-xs font-bold text-slate-400 mt-1 uppercase tracking-[0.2em]">Hukuk Takip Sistemi</p>
          </div>

          <h3 class="text-lg font-bold text-slate-700 mb-6 text-center">
            {{ authModu === 'giris' ? 'Sisteme Giriş Yapın' : 'Yeni Hesap Oluşturun' }}
          </h3>

          @if(authHata) {
            <div class="p-3 bg-red-50 text-red-600 border border-red-200 rounded-xl text-sm font-medium mb-4 text-center">
              {{ authHata }}
            </div>
          }

          <div class="space-y-4">
            <div>
              <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1 tracking-wider">E-Posta Adresiniz</label>
              <input [(ngModel)]="emailGiris" type="email" placeholder="ornek@mail.com" class="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700 font-medium">
            </div>
            <div>
              <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1 tracking-wider">Şifreniz</label>
              <input [(ngModel)]="sifreGiris" (keyup.enter)="authIslemi()" type="password" placeholder="••••••••" class="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700 font-medium">
              @if(authModu === 'kayit') { <p class="text-[10px] text-slate-400 mt-1 ml-1">En az 6 karakter olmalıdır.</p> }
            </div>

            <button (click)="authIslemi()" [disabled]="authYukleniyor" class="w-full bg-blue-600 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-blue-600/30 hover:bg-blue-700 hover:shadow-blue-600/40 active:scale-[0.98] transition-all disabled:opacity-70 flex justify-center items-center gap-2 mt-2">
               @if(authYukleniyor) {
                 <div class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
               }
               {{ authModu === 'giris' ? 'Giriş Yap' : 'Hesabımı Oluştur' }}
            </button>
          </div>

          <div class="mt-8 text-center pt-6 border-t border-slate-100">
            <p class="text-xs text-slate-500 font-medium">
              {{ authModu === 'giris' ? 'Sistemde henüz hesabınız yok mu?' : 'Zaten bir hesabınız var mı?' }}
              <button (click)="authModDegistir()" class="text-blue-600 font-bold hover:underline ml-1 uppercase tracking-wider">
                {{ authModu === 'giris' ? 'Kayıt Olun' : 'Giriş Yapın' }}
              </button>
            </p>
          </div>
        </div>
      </div>
    } 

    <!-- 3. ANA UYGULAMA (GİRİŞ YAPILDIKTAN SONRA) -->
    @else {
      <div class="flex h-screen bg-slate-50 font-sans overflow-hidden">
        
        <!-- SIDEBAR -->
        <aside class="w-64 bg-slate-900 text-white flex flex-col shadow-2xl z-10 hidden md:flex shrink-0">
          
          <div class="p-8 border-b border-slate-800 flex flex-col items-center text-center">
            <div class="w-24 h-24 text-white drop-shadow-xl mb-4">
              <svg viewBox="0 0 100 100" fill="currentColor" class="w-full h-full">
                <polygon points="45,5 51,5 36,45 30,45" />
                <polygon points="28,52 34,52 14,95 8,95" />
                <polygon points="53,5 59,5 78,50 71,53" />
                <polygon points="51,56 83,68 78,80 46,68" />
                <polygon points="60,70 65,72 50,105 45,103" />
                <rect x="65" y="85" width="25" height="2" />
                <rect x="62" y="89" width="31" height="2" />
                <rect x="59" y="93" width="37" height="3" />
              </svg>
            </div>
            <div class="flex flex-col justify-center">
              <h1 class="text-[20px] font-medium tracking-[0.3em] lowercase leading-none font-mono">akyavaş</h1>
              <p class="text-[12px] tracking-[0.2em] text-slate-400 mt-2 lowercase font-mono">hukuk bürosu</p>
            </div>
          </div>

          <nav class="flex-1 p-4 space-y-2 cursor-pointer overflow-y-auto custom-scrollbar">
            <a (click)="sayfaDegistir('davalar')" [class]="getMenuClass('davalar')" class="flex items-center gap-3 px-4 py-3 rounded-lg transition-all group">
              <svg class="w-5 h-5 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>
              <span>Dava Dosyaları</span>
            </a>
            <a (click)="sayfaDegistir('muvekkiller')" [class]="getMenuClass('muvekkiller')" class="flex items-center gap-3 px-4 py-3 rounded-lg transition-all group">
              <svg class="w-5 h-5 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
              <span>Müvekkil Yönetimi</span>
            </a>
            <a (click)="sayfaDegistir('ajanda')" [class]="getMenuClass('ajanda')" class="flex items-center gap-3 px-4 py-3 rounded-lg transition-all group">
              <svg class="w-5 h-5 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              <span>Ajanda</span>
            </a>
          </nav>

          <div class="p-4 border-t border-slate-800 flex justify-between items-center">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700">
                <svg class="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-bold uppercase">{{ user.email }}</p>
                <p class="text-xs font-medium flex items-center gap-1 text-emerald-400">Bulut Aktif</p>
              </div>
            </div>
            
            <!-- ÇIKIŞ YAP BUTONU -->
            <button (click)="cikisYap()" class="p-2 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-all" title="Güvenli Çıkış Yap">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
            </button>
          </div>
        </aside>

        <!-- ANA İÇERİK (Eski Kodların Aynısı) -->
        <main class="flex-1 flex flex-col h-screen overflow-hidden relative">
          <header class="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-8 shadow-sm flex-shrink-0">
            <h2 class="text-2xl font-bold text-slate-800">
              @switch (aktifSayfa) {
                @case ('davalar') { Dava Dosyaları }
                @case ('muvekkiller') { Müvekkil Yönetimi }
                @case ('ajanda') { Duruşma Takvimi }
                @case ('detay') { Dosya Yönetimi ve Finans }
              }
            </h2>
            
            <div class="flex gap-3">
              @if (aktifSayfa === 'davalar') {
                <button (click)="dosyaFormunuAc()" class="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 shadow-sm transition-colors font-medium">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                  Yeni Dosya
                </button>
              } @else if (aktifSayfa === 'muvekkiller') {
                <button (click)="muvekkilFormunuAc()" class="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 shadow-sm transition-colors font-medium">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"></path></svg>
                  Yeni Müvekkil
                </button>
              } @else if (aktifSayfa === 'detay' && seciliDava) {
                <button (click)="dosyaFormunuAc(seciliDava)" class="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 shadow-sm transition-colors font-medium">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                  Dosyayı Düzenle
                </button>
              }
            </div>
          </header>

          <div class="flex-1 overflow-auto p-8 custom-scrollbar relative">
            @if(islemYapiyor) {
              <div class="absolute top-4 right-8 bg-slate-800 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 z-50 animate-pulse text-sm">
                <div class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Buluta Kaydediliyor...
              </div>
            }

            @switch (aktifSayfa) {
              @case ('davalar') {
                <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-col sm:flex-row gap-4">
                  <div class="flex-1 relative">
                    <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                    </div>
                    <input [(ngModel)]="aramaMetni" type="text" placeholder="Dosya No, Müvekkil veya Mahkeme ara..." class="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                  </div>
                  <div class="sm:w-64">
                    <select [(ngModel)]="durumFiltresi" class="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-white font-medium text-slate-700">
                      <option value="Tümü">Tüm Durumlar</option>
                      <option value="Derdest">Derdest Dosyalar</option>
                      <option value="İstinaf/Temyiz">İstinaf/Temyizdekiler</option>
                      <option value="Kapalı">Kapalı Dosyalar</option>
                    </select>
                  </div>
                </div>

                <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                  <div class="overflow-x-auto custom-scrollbar">
                    <table class="w-full text-left border-collapse min-w-max">
                      <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-xs font-semibold tracking-wider">
                          <th class="p-5">Dosya No</th>
                          <th class="p-5">Müvekkil</th>
                          <th class="p-5">Mahkeme / Konu</th>
                          <th class="p-5">Sonraki Duruşma</th>
                          <th class="p-5">Durum</th>
                          <th class="p-5 text-right">İşlemler</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        @for (dava of filtrelenmisDavalar; track dava.id) {
                          <tr class="hover:bg-slate-50 transition-colors group">
                            <td class="p-5 font-medium text-slate-700">{{ dava.dosyaNo }}</td>
                            <td class="p-5 text-slate-600 font-medium">{{ dava.muvekkil }}</td>
                            <td class="p-5">
                              <div class="text-slate-800 font-medium">{{ dava.mahkeme }}</div>
                              <div class="text-xs text-slate-500 mt-1">{{ dava.konu }}</div>
                            </td>
                            <td class="p-5 text-slate-600">
                               @if(dava.durusmaTarihi) {
                                 <span class="flex items-center gap-2">
                                   <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                                   {{ formatTarih(dava.durusmaTarihi) }}
                                 </span>
                               } @else {
                                 <span class="text-slate-400 text-sm">-</span>
                               }
                            </td>
                            <td class="p-5">
                              <span (click)="durumDegistir(dava)" [class]="getDurumClass(dava.durum)" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border whitespace-nowrap cursor-pointer hover:shadow-md hover:opacity-90 transition-all select-none" title="Durumu Değiştirmek İçin Tıklayın">
                                {{ dava.durum }}
                                <svg class="w-3 h-3 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                              </span>
                            </td>
                            <td class="p-5 text-right">
                              <div class="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button (click)="detayaGit(dava)" class="text-indigo-500 hover:bg-indigo-50 p-2 rounded-lg transition-colors" title="Detay, Evraklar ve Finans">
                                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                                </button>
                                <button (click)="dosyaFormunuAc(dava)" class="text-amber-500 hover:bg-amber-50 p-2 rounded-lg transition-colors" title="Düzenle">
                                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                                </button>
                                <button (click)="silmeOnayiIste(dava.id, 'dava')" class="text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors" title="Sil">
                                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        } @empty {
                          <tr>
                            <td colspan="6" class="p-10 text-center text-slate-400">
                              <div class="flex flex-col items-center">
                                <svg class="w-12 h-12 mb-3 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                                <p class="text-lg font-medium">Kriterlere uygun dosya bulunamadı.</p>
                              </div>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              }

              @case ('muvekkiller') {
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  @for (m of muvekkiller; track m.id) {
                    <div class="bg-white rounded-3xl shadow-sm border border-slate-200 p-8 flex flex-col hover:shadow-xl hover:border-blue-200 transition-all group h-full">
                       <div class="flex items-center gap-4 mb-6">
                         <div class="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-2xl flex items-center justify-center font-black text-2xl shadow-lg shadow-blue-500/20 shrink-0 group-hover:rotate-6 transition-transform">{{ m.adSoyad.charAt(0) }}</div>
                         <div class="flex-1 overflow-hidden">
                           <h3 class="font-black text-slate-800 text-lg leading-tight truncate">{{ m.adSoyad }}</h3>
                           <p class="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest">{{ m.tcKimlik || 'TC/VKN Yok' }}</p>
                         </div>
                       </div>

                       <div class="space-y-3 mb-8 flex-1">
                          <div class="flex items-center gap-3 text-slate-600">
                            <div class="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-blue-500 transition-colors shrink-0"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg></div>
                            <span class="text-xs font-bold truncate">{{ m.telefon || 'Belirtilmedi' }}</span>
                          </div>

                          @if(m.eposta) {
                            <div class="flex items-center gap-3 text-slate-600">
                              <div class="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-blue-500 transition-colors shrink-0"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg></div>
                              <span class="text-xs font-bold truncate">{{ m.eposta }}</span>
                            </div>
                          }

                          @if(m.bankaBilgileri) {
                            <div class="flex items-center gap-3 text-slate-600">
                              <div class="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-blue-500 transition-colors shrink-0"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path></svg></div>
                              <span class="text-xs font-bold truncate" title="{{ m.bankaBilgileri }}">{{ m.bankaBilgileri }}</span>
                            </div>
                          }

                          @if(m.adres) {
                            <div class="flex items-start gap-3 text-slate-600">
                              <div class="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-blue-500 transition-colors shrink-0"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.242-4.243a8 8 0 1111.314 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg></div>
                              <span class="text-[11px] font-medium leading-tight mt-1.5 line-clamp-2" title="{{ m.adres }}">{{ m.adres }}</span>
                            </div>
                          }
                       </div>

                       <div class="pt-5 border-t border-slate-100 flex justify-between items-center">
                          <div>
                            <p class="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Toplam Borç</p>
                            <p class="text-lg font-black text-rose-600">{{ formatPara(hesaplaMuvekkilFinans(m.id).kalanVekaletBorcu) }}</p>
                          </div>
                          <div class="flex gap-1 shrink-0">
                            <button (click)="muvekkilFormunuAc(m)" class="p-2.5 bg-slate-50 text-slate-400 hover:bg-blue-600 hover:text-white rounded-xl transition-all shadow-sm"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button>
                            <button (click)="silmeOnayiIste(m.id, 'muvekkil')" class="p-2.5 bg-slate-50 text-slate-400 hover:bg-red-500 hover:text-white rounded-xl transition-all shadow-sm"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                          </div>
                       </div>
                    </div>
                  } @empty {
                    <div class="col-span-full py-20 text-center text-slate-400 font-bold italic">Müvekkil kaydı bulunmuyor.</div>
                  }
                </div>
              }

              @case ('ajanda') {
                <div class="max-w-4xl mx-auto space-y-6 animate-in fade-in zoom-in duration-500">
                  <div class="bg-white rounded-3xl shadow-xl border border-slate-200 p-10 relative overflow-hidden">
                    <div class="absolute top-0 right-0 w-40 h-40 bg-blue-500/5 rounded-full -mr-20 -mt-20"></div>
                    <h3 class="text-2xl font-black text-slate-800 mb-10 flex items-center gap-4 uppercase tracking-tighter">
                      <div class="w-10 h-10 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg></div>
                      Yaklaşan Duruşma Takvimi
                    </h3>
                    <div class="space-y-6">
                      @for (dava of davalar; track dava.id) {
                        @if (dava.durusmaTarihi && dava.durum !== 'Kapalı') {
                          <div (click)="detayaGit(dava)" class="flex items-center gap-6 p-6 rounded-3xl border border-slate-100 bg-slate-50 hover:bg-white hover:shadow-xl hover:scale-[1.02] transition-all cursor-pointer group">
                             <div class="text-center min-w-[70px]">
                               <p class="text-[10px] font-black text-blue-600 uppercase tracking-widest">{{ formatTarihAy(dava.durusmaTarihi) }}</p>
                               <p class="text-3xl font-black text-slate-800 tracking-tighter">{{ formatTarihGun(dava.durusmaTarihi) }}</p>
                             </div>
                             <div class="flex-1 border-l border-slate-200 pl-6">
                               <h4 class="font-black text-slate-800 uppercase tracking-tight group-hover:text-blue-600 transition-colors">{{ dava.dosyaNo }} - {{ dava.muvekkil }}</h4>
                               <p class="text-xs font-bold text-slate-500 mt-1 uppercase">{{ dava.mahkeme }}</p>
                             </div>
                             <div class="text-right">
                               <span class="px-4 py-1.5 bg-white rounded-full text-[10px] font-black text-slate-600 border border-slate-200 shadow-sm uppercase tracking-widest">{{ hesaplaKalanGun(dava.durusmaTarihi) }}</span>
                             </div>
                          </div>
                        }
                      } @empty {
                        <div class="text-center py-20 text-slate-300 font-bold italic uppercase tracking-widest">Yakın zamanda duruşma bulunmuyor.</div>
                      }
                    </div>
                  </div>
                </div>
              }

              @case ('detay') {
                @if (seciliDava) {
                  <div class="space-y-6 max-w-7xl mx-auto pb-10">
                    <div class="flex items-center gap-4">
                      <button (click)="sayfaDegistir('davalar')" class="p-2.5 bg-white rounded-lg shadow-sm border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                      </button>
                      <h3 class="text-2xl font-bold text-slate-800 tracking-tight">Dosya: {{ seciliDava.dosyaNo }}</h3>
                      <span (click)="durumDegistir(seciliDava)" [class]="getDurumClass(seciliDava.durum)" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold border ml-auto cursor-pointer hover:shadow-md hover:opacity-90 transition-all select-none" title="Durumu Değiştirmek İçin Tıklayın">
                        {{ seciliDava.durum }}
                        <svg class="w-4 h-4 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                      </span>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      
                      <!-- Sol Sütun -->
                      <div class="lg:col-span-7 space-y-6">
                        
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-slate-200 grid grid-cols-2 gap-4">
                           <div class="col-span-2 border-b border-slate-100 pb-2 mb-2">
                             <h4 class="font-bold text-slate-800 flex items-center gap-2">
                               <svg class="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                               Genel Dosya Bilgileri
                             </h4>
                           </div>
                           <div>
                              <p class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Müvekkil</p>
                              <p class="font-medium text-slate-800">{{ seciliDava.muvekkil }}</p>
                           </div>
                           <div>
                              <p class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Karşı Taraf</p>
                              <p class="font-medium text-slate-800">{{ seciliDava.karsiTaraf || '-' }}</p>
                           </div>
                           <div class="col-span-2 sm:col-span-1">
                              <p class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Mahkeme</p>
                              <p class="font-medium text-slate-800">{{ seciliDava.mahkeme }}</p>
                           </div>
                           <div class="col-span-2 sm:col-span-1">
                              <p class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Konu</p>
                              <p class="font-medium text-slate-800">{{ seciliDava.konu }}</p>
                           </div>
                           
                           @if (seciliDava.durum === 'İstinaf/Temyiz' || seciliDava.istinafMahkemesi) {
                             <div class="col-span-2 p-3 bg-orange-50 rounded-lg border border-orange-100 mt-2">
                                <p class="text-[10px] text-orange-800 font-bold uppercase tracking-wider mb-0.5">İstinaf / Temyiz Mahkemesi</p>
                                <p class="font-medium text-slate-800">{{ seciliDava.istinafMahkemesi || 'Belirtilmedi' }}</p>
                             </div>
                           }

                           <div class="col-span-2 bg-blue-50 p-3 rounded-lg border border-blue-100 mt-2 flex items-center justify-between">
                              <div>
                                <p class="text-xs text-blue-600 font-bold uppercase tracking-wider mb-0.5">Duruşma / Süre</p>
                                <p class="font-bold text-slate-800">
                                  {{ seciliDava.durusmaTarihi ? formatTarih(seciliDava.durusmaTarihi) : 'Tarih Belirlenmedi' }}
                                </p>
                              </div>
                              @if(seciliDava.durusmaTarihi) {
                                <span class="px-3 py-1 bg-white rounded text-xs font-bold shadow-sm text-slate-600 border border-blue-100">
                                  {{ hesaplaKalanGun(seciliDava.durusmaTarihi) }}
                                </span>
                              }
                           </div>
                        </div>

                        <div class="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-[350px]">
                          <div class="flex border-b border-slate-200 bg-slate-50">
                             <button (click)="aktifDetaySekmesi = 'notlar'" [class.border-blue-500]="aktifDetaySekmesi === 'notlar'" [class.text-blue-600]="aktifDetaySekmesi === 'notlar'" [class.border-transparent]="aktifDetaySekmesi !== 'notlar'" [class.text-slate-500]="aktifDetaySekmesi !== 'notlar'" class="flex-1 py-3 font-bold text-sm border-b-2 transition-colors flex items-center justify-center gap-2">
                               <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                               Notlar
                             </button>
                             <button (click)="aktifDetaySekmesi = 'evraklar'" [class.border-blue-500]="aktifDetaySekmesi === 'evraklar'" [class.text-blue-600]="aktifDetaySekmesi === 'evraklar'" [class.border-transparent]="aktifDetaySekmesi !== 'evraklar'" [class.text-slate-500]="aktifDetaySekmesi !== 'evraklar'" class="flex-1 py-3 font-bold text-sm border-b-2 transition-colors flex items-center justify-center gap-2">
                               <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path></svg>
                               Evrak Bağlantıları
                             </button>
                          </div>

                          <div class="p-5 flex-1 flex flex-col h-full">
                            @if (aktifDetaySekmesi === 'notlar') {
                              <textarea [(ngModel)]="seciliDava.notlar" (blur)="davaKaydetCloud(seciliDava)" placeholder="Duruşma notları, tensip zaptı özetleri, eksik evraklar vb... (Otomatik kaydedilir)" class="w-full h-64 p-4 bg-amber-50/30 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none text-slate-700 leading-relaxed text-sm"></textarea>
                            }

                            @if (aktifDetaySekmesi === 'evraklar') {
                              <div class="flex flex-col h-full">
                                 <div class="flex gap-2 mb-4">
                                    <input [(ngModel)]="yeniEvrak.isim" type="text" placeholder="Evrak Adı (Örn: Dava Dilekçesi)" class="w-1/3 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                    <input [(ngModel)]="yeniEvrak.url" (keyup.enter)="evrakEkle()" type="text" placeholder="Bağlantı URL (Google Drive, UYAP vb.)" class="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                    <button (click)="evrakEkle()" class="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm shrink-0">
                                      Ekle
                                    </button>
                                 </div>
                                 
                                 <div class="flex-1 overflow-y-auto space-y-2 pr-1">
                                    @for (evrak of seciliDava.evraklar; track evrak.id) {
                                      <div class="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg shadow-sm hover:border-blue-300 transition-colors group">
                                        <div class="flex items-center gap-3 overflow-hidden">
                                          <div class="w-8 h-8 rounded bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                                          </div>
                                          <div class="truncate">
                                            <p class="font-bold text-sm text-slate-800 truncate">{{ evrak.isim }}</p>
                                          </div>
                                        </div>
                                        
                                        <div class="flex items-center gap-2 shrink-0">
                                          <a [href]="evrak.url" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 bg-slate-100 hover:bg-blue-100 hover:text-blue-700 text-slate-600 text-xs font-bold rounded transition-colors flex items-center gap-1">
                                            <span>Aç</span>
                                            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                                          </a>
                                          <button (click)="evrakSil(evrak.id)" class="text-slate-300 hover:text-red-500 p-1 transition-colors opacity-0 group-hover:opacity-100">
                                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                          </button>
                                        </div>
                                      </div>
                                    } @empty {
                                      <div class="text-center py-10 flex flex-col items-center">
                                        <svg class="w-12 h-12 text-slate-200 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path></svg>
                                        <p class="text-sm font-medium text-slate-400">Bu dosyaya ait bağlantı eklenmemiş.</p>
                                      </div>
                                    }
                                 </div>
                              </div>
                            }

                          </div>
                        </div>
                      </div>

                      <!-- Sağ Sütun: DOSYA İÇİ FİNANS -->
                      <div class="lg:col-span-5 space-y-6">
                         <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                           
                           <div class="bg-slate-800 p-4 text-white">
                             <h4 class="font-bold flex items-center gap-2">
                               <svg class="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                               Dosya Finans ve Masraf Takibi
                             </h4>
                           </div>

                           <div class="p-5 space-y-5">
                              <div class="grid grid-cols-2 gap-3">
                                <div class="bg-rose-50 border border-rose-100 p-3 rounded-lg relative overflow-hidden group">
                                  <p class="text-[10px] font-bold text-rose-800 uppercase mb-1">Kalan Vekalet Ücreti</p>
                                  <p class="text-lg font-bold text-rose-700">{{ formatPara(getDavaFinans(seciliDava).kalanVekalet) }}</p>
                                  <p class="text-[10px] text-rose-600 mt-1">Anlaşılan: {{ formatPara(seciliDava.vekaletUcreti || 0) }}</p>
                                </div>

                                <div class="bg-emerald-50 border border-emerald-100 p-3 rounded-lg relative overflow-hidden group">
                                  <p class="text-[10px] font-bold text-emerald-800 uppercase mb-1">Emanet Masraf Kasası</p>
                                  <p class="text-lg font-bold text-emerald-700">{{ formatPara(getDavaFinans(seciliDava).emanetBakiye) }}</p>
                                  <p class="text-[10px] text-emerald-600 mt-1">Kalan kullanılabilir avans</p>
                                </div>
                              </div>

                              <div class="bg-slate-50 border border-slate-200 p-4 rounded-lg">
                                 <p class="text-xs font-bold text-slate-700 mb-3 border-b border-slate-200 pb-2">Yeni Finansal İşlem Ekle</p>
                                 
                                 <div class="space-y-3">
                                   <div class="grid grid-cols-2 gap-2">
                                     <div>
                                       <label class="block text-[10px] font-bold text-slate-500 mb-0.5">İşlem Türü</label>
                                       <select [(ngModel)]="yeniIslem.tur" class="w-full px-2 py-1.5 text-sm border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-white">
                                         <option value="Vekalet Ücreti">Vekalet Tahsilatı</option>
                                         <option value="Masraf Avansı (Giriş)">Masraf Avansı (Müvekkilden)</option>
                                         <option value="Masraf Harcaması (Çıkış)">Masraf Çıkışı (Harcama)</option>
                                       </select>
                                     </div>
                                     <div>
                                       <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Tarih</label>
                                       <input [(ngModel)]="yeniIslem.tarih" type="date" class="w-full px-2 py-1.5 text-sm border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 outline-none">
                                     </div>
                                   </div>
                                   
                                   <div class="flex gap-2 items-end">
                                      <div class="w-1/3">
                                        <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Tutar (₺)</label>
                                        <input [(ngModel)]="yeniIslem.tutar" type="number" min="0" placeholder="0.00" class="w-full px-2 py-1.5 text-sm border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 outline-none">
                                      </div>
                                      <div class="flex-1">
                                        <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Açıklama</label>
                                        <input [(ngModel)]="yeniIslem.aciklama" (keyup.enter)="finansalIslemEkle()" type="text" placeholder="Örn: Bilirkişi ücreti..." class="w-full px-2 py-1.5 text-sm border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 outline-none">
                                      </div>
                                      <button (click)="finansalIslemEkle()" class="px-3 py-1.5 bg-slate-800 text-white text-sm font-medium rounded hover:bg-slate-700 transition-colors" title="Ekle">
                                         Ekle
                                      </button>
                                   </div>
                                 </div>
                              </div>

                              <div>
                                 <p class="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">İşlem Geçmişi</p>
                                 <div class="max-h-60 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                                    @for (islem of seciliDava.finansalIslemler; track islem.id) {
                                      <div class="flex flex-col p-2.5 bg-white border border-slate-200 rounded shadow-sm text-sm group relative hover:border-blue-300 transition-colors">
                                        
                                        <div class="flex justify-between items-start mb-1">
                                           <div class="flex items-center gap-2">
                                             @if (islem.tur === 'Vekalet Ücreti') {
                                               <span class="w-2 h-2 rounded-full bg-blue-500" title="Vekalet"></span>
                                             } @else if (islem.tur === 'Masraf Avansı (Giriş)') {
                                               <span class="w-2 h-2 rounded-full bg-emerald-500" title="Avans Giriş"></span>
                                             } @else {
                                               <span class="w-2 h-2 rounded-full bg-orange-500" title="Masraf Çıkış"></span>
                                             }
                                             <span class="font-bold text-slate-700 text-xs">{{ islem.tur }}</span>
                                           </div>
                                           <span [class]="islem.tur === 'Masraf Harcaması (Çıkış)' ? 'text-orange-600' : (islem.tur === 'Vekalet Ücreti' ? 'text-blue-600' : 'text-emerald-600')" class="font-extrabold">
                                             {{ islem.tur === 'Masraf Harcaması (Çıkış)' ? '-' : '+' }}{{ formatPara(islem.tutar) }}
                                           </span>
                                        </div>
                                        
                                        <div class="flex justify-between items-end">
                                          <p class="text-xs text-slate-500">{{ islem.aciklama }}</p>
                                          <div class="flex items-center gap-2">
                                             <span class="text-[10px] text-slate-400 font-medium">{{ islem.tarih }}</span>
                                             <button (click)="finansalIslemSil(islem.id)" class="text-slate-300 hover:text-red-500 transition-colors p-0.5" title="İşlemi Sil">
                                               <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                             </button>
                                          </div>
                                        </div>

                                      </div>
                                    } @empty {
                                      <div class="text-center py-6 text-xs font-medium text-slate-400 bg-slate-50 rounded border border-slate-100 border-dashed">
                                        Bu dosyaya ait henüz bir finansal işlem girilmemiş.
                                      </div>
                                    }
                                 </div>
                              </div>
                           </div>
                         </div>
                      </div>

                    </div>
                  </div>
                }
              }
            }
          </div>

          <!-- DAVA FORM MODAL -->
          @if (davaFormAcik) {
            <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in-up">
                <div class="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                  <h3 class="text-lg font-bold text-slate-800">
                    {{ formModu === 'ekle' ? 'Yeni Dava Dosyası' : 'Dosyayı Düzenle' }}
                  </h3>
                  <button (click)="davaFormKapat()" class="text-slate-400 hover:text-slate-600 transition-colors">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                  </button>
                </div>
                
                <div class="p-6 space-y-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
                  <div class="grid grid-cols-2 gap-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Dosya No <span class="text-red-500">*</span></label>
                      <input [(ngModel)]="islemGorenDava.dosyaNo" type="text" placeholder="2024/123 E." class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                    </div>
                    <div>
                      <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Müvekkil <span class="text-red-500">*</span></label>
                      <select [(ngModel)]="islemGorenDava.muvekkilId" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all">
                        <option [ngValue]="undefined" disabled>Müvekkil Seçiniz</option>
                        @for(m of muvekkiller; track m.id) {
                          <option [ngValue]="m.id">{{ m.adSoyad }}</option>
                        }
                      </select>
                    </div>
                  </div>

                  <div>
                    <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Karşı Taraf</label>
                    <input [(ngModel)]="islemGorenDava.karsiTaraf" type="text" placeholder="Örn: XYZ Şirketi veya Şahıs" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                  </div>

                  <div>
                    <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Mahkeme ve Konu</label>
                    <div class="flex gap-2">
                      <input [(ngModel)]="islemGorenDava.mahkeme" type="text" placeholder="Örn: İst. 1. Asliye Huk." class="w-3/5 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                      <input [(ngModel)]="islemGorenDava.konu" type="text" placeholder="İşe İade" class="w-2/5 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                    </div>
                  </div>
                  
                  <div class="grid grid-cols-2 gap-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Durum</label>
                      <select [(ngModel)]="islemGorenDava.durum" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white">
                        <option value="Derdest">Derdest</option>
                        <option value="İstinaf/Temyiz">İstinaf/Temyiz</option>
                        <option value="Kapalı">Kapalı</option>
                      </select>
                    </div>
                    <div>
                      <label class="block text-xs font-bold text-slate-500 uppercase mb-1">Duruşma Tarihi</label>
                      <input [(ngModel)]="islemGorenDava.durusmaTarihi" type="date" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-700">
                    </div>
                  </div>

                  @if (islemGorenDava.durum === 'İstinaf/Temyiz') {
                    <div class="p-3 bg-orange-50 border border-orange-200 rounded-lg mt-2">
                       <label class="block text-xs font-bold text-orange-800 uppercase mb-1">İstinaf/Temyiz Mahkemesi</label>
                       <input [(ngModel)]="islemGorenDava.istinafMahkemesi" type="text" class="w-full px-3 py-2 border border-orange-200 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-white">
                    </div>
                  }

                  <div class="border-t border-slate-100 pt-3 mt-2">
                     <label class="block text-xs font-bold text-blue-600 uppercase mb-1">Anlaşılan Vekalet Ücreti (₺)</label>
                     <input [(ngModel)]="islemGorenDava.vekaletUcreti" type="number" min="0" placeholder="0.00" class="w-full px-3 py-2 border border-blue-200 bg-blue-50 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                  </div>
                </div>

                <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                  <button (click)="davaFormKapat()" class="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-lg transition-colors">İptal</button>
                  <button (click)="davaKaydet()" class="px-5 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 shadow-md transition-all">Kaydet</button>
                </div>
              </div>
            </div>
          }

          <!-- MÜVEKKİL FORM MODAL -->
          @if (muvekkilFormAcik) {
            <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in-up">
                <div class="bg-indigo-600 px-6 py-4 flex justify-between items-center">
                  <h3 class="text-lg font-bold text-white">
                    {{ formModu === 'ekle' ? 'Yeni Müvekkil Kaydı' : 'Müvekkil Düzenle' }}
                  </h3>
                  <button (click)="muvekkilFormKapat()" class="text-indigo-200 hover:text-white transition-colors">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                  </button>
                </div>
                
                <div class="p-6 space-y-4 max-h-[75vh] overflow-y-auto custom-scrollbar">
                  <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Ad Soyad / Unvan <span class="text-red-500">*</span></label>
                    <input [(ngModel)]="islemGorenMuvekkil.adSoyad" type="text" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none">
                  </div>
                  
                  <div class="grid grid-cols-2 gap-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 mb-1">TC Kimlik / VKN</label>
                      <input [(ngModel)]="islemGorenMuvekkil.tcKimlik" type="text" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none">
                    </div>
                    <div>
                      <label class="block text-xs font-bold text-slate-500 mb-1">Telefon</label>
                      <input [(ngModel)]="islemGorenMuvekkil.telefon" type="text" placeholder="05XX..." class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none">
                    </div>
                  </div>

                  <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">E-Posta Adresi</label>
                    <input [(ngModel)]="islemGorenMuvekkil.eposta" type="email" placeholder="ornek@mail.com" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none">
                  </div>

                  <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Banka ve IBAN Bilgisi</label>
                    <input [(ngModel)]="islemGorenMuvekkil.bankaBilgileri" type="text" placeholder="TR..." class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none">
                  </div>

                  <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Açık Adres</label>
                    <textarea [(ngModel)]="islemGorenMuvekkil.adres" rows="3" class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none resize-none"></textarea>
                  </div>
                </div>

                <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                  <button (click)="muvekkilFormKapat()" class="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-lg transition-colors">İptal</button>
                  <button (click)="muvekkilKaydet()" class="px-6 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 shadow-md transition-all">Kaydet</button>
                </div>
              </div>
            </div>
          }

        </main>
      </div>
    }
  `,
  styles: [`
    @keyframes fade-in-up {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-fade-in-up {
      animation: fade-in-up 0.3s ease-out forwards;
    }
    .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
    .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: #94a3b8; }
  `]
})
export class App implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  
  // Firebase Auth State
  app: any;
  auth: any;
  db: any;
  user: User | null = null;
  authInitialized = false;
  
  // Login Ekranı State
  emailGiris = '';
  sifreGiris = '';
  authModu: 'giris' | 'kayit' = 'giris';
  authHata = '';
  authYukleniyor = false;

  // Veriler ve Diğer State'ler
  yukleniyor = false;
  islemYapiyor = false;
  sistemHatasi = '';
  davalar: DavaDosyasi[] = [];
  muvekkiller: Muvekkil[] = [];
  aktifSayfa: SayfaTipi = 'davalar';
  seciliDava: DavaDosyasi | null = null;
  
  aktifDetaySekmesi: DetaySekmesi = 'notlar';
  formHata = '';
  islemHata = '';
  evrakHata = '';
  
  aramaMetni = '';
  durumFiltresi = 'Tümü';
  
  davaFormAcik = false;
  muvekkilFormAcik = false;
  formModu: 'ekle' | 'duzenle' = 'ekle';
  islemGorenDava: Partial<DavaDosyasi> = {};
  islemGorenMuvekkil: Partial<Muvekkil> = {};
  yeniIslem: Partial<FinansalIslem> = { tur: 'Vekalet Ücreti' };
  yeniEvrak: Partial<EvrakBaglantisi> = {};
  silinecekDavaId: number | null = null;
  silinecekMuvekkilId: number | null = null;

  ngOnInit() {
    this.initFirebase();
  }

  sayfayiYenile() {
    window.location.reload();
  }

  // --- BULUT BAĞLANTISI ---
  async initFirebase() {
    try {
      this.sistemHatasi = '';
      const config = getFirebaseConfig();
      this.app = initializeApp(config);
      this.auth = getAuth(this.app);
      this.db = getFirestore(this.app);

      // Artık oturum değişikliklerini dinliyoruz.
      onAuthStateChanged(this.auth, (user: User | null) => {
        this.user = user;
        this.authInitialized = true;
        
        if (user) {
          this.verileriDinle(); // Kullanıcı varsa verileri çek
        } else {
          // Kullanıcı yoksa (çıkış yaptıysa veya ilk defa giriyorsa) listeleri temizle
          this.davalar = [];
          this.muvekkiller = [];
        }
        this.cdr.detectChanges();
      });

      // NOT: Önceden burada Anonim Giriş (signInAnonymously) yapıyorduk. Artık sildik! 
      // Kullanıcı şifresiyle girecek. Sadece teknik bir önizleme (Canvas) ortamındaysak token kullanılır.
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(this.auth, __initial_auth_token);
      }
      
    } catch (e: any) {
      console.error('Firebase Hatası:', e);
      this.sistemHatasi = e.message || 'Firebase bağlantısı sağlanamadı.';
      this.authInitialized = true;
      this.cdr.detectChanges();
    }
  }

  // --- GİRİŞ / KAYIT / ÇIKIŞ METOTLARI ---
  authModDegistir() {
    this.authModu = this.authModu === 'giris' ? 'kayit' : 'giris';
    this.authHata = '';
  }

  async authIslemi() {
    if (!this.emailGiris || !this.sifreGiris) {
      this.authHata = "Lütfen e-posta ve şifrenizi girin.";
      return;
    }
    
    this.authYukleniyor = true;
    this.authHata = '';

    try {
      if (this.authModu === 'giris') {
        // Sisteme Giriş Yap
        await signInWithEmailAndPassword(this.auth, this.emailGiris, this.sifreGiris);
      } else {
        // Yeni Hesap Oluştur
        await createUserWithEmailAndPassword(this.auth, this.emailGiris, this.sifreGiris);
      }
      // İşlem başarılı olursa 'onAuthStateChanged' tetiklenir ve ekran değişir.
    } catch (e: any) {
      console.error("Giriş Hatası:", e.code);
      if (e.code === 'auth/invalid-credential' || e.code === 'auth/user-not-found' || e.code === 'auth/wrong-password') {
        this.authHata = "E-posta adresiniz veya şifreniz hatalı.";
      } else if (e.code === 'auth/email-already-in-use') {
        this.authHata = "Bu e-posta adresi ile zaten kayıt olunmuş.";
      } else if (e.code === 'auth/weak-password') {
        this.authHata = "Şifreniz en az 6 karakter olmalıdır.";
      } else if (e.code === 'auth/invalid-email') {
        this.authHata = "Geçerli bir e-posta adresi giriniz.";
      } else {
        this.authHata = "İşlem başarısız oldu. Lütfen tekrar deneyin.";
      }
    } finally {
      this.authYukleniyor = false;
      this.cdr.detectChanges();
    }
  }

  async cikisYap() {
    try {
      await signOut(this.auth);
      // Çıkış yapınca form verilerini temizle ki bir sonraki girişte boş gelsin
      this.emailGiris = '';
      this.sifreGiris = '';
    } catch (e) {
      console.error("Çıkış yapılırken hata oluştu", e);
    }
  }

  // --- VERİ ÇEKME ---
  verileriDinle() {
    if (!this.user) return;
    this.yukleniyor = true;

    // Davaları Dinle
    const dRef = collection(this.db, 'artifacts', appId, 'users', this.user.uid, 'davalar');
    onSnapshot(dRef, (sn: any) => {
      this.davalar = sn.docs.map((d: any) => ({ id: Number(d.id), ...d.data() })).sort((a: any, b: any) => b.id - a.id);
      if (this.seciliDava) {
        this.seciliDava = this.davalar.find((d: any) => d.id === this.seciliDava!.id) || null;
      }
      this.yukleniyor = false;
      this.cdr.detectChanges();
    }, (err: any) => {
      this.yukleniyor = false;
      this.cdr.detectChanges();
    });

    // Müvekkilleri Dinle
    const mRef = collection(this.db, 'artifacts', appId, 'users', this.user.uid, 'muvekkiller');
    onSnapshot(mRef, (sn: any) => {
      this.muvekkiller = sn.docs.map((d: any) => ({ id: Number(d.id), ...d.data() })).sort((a: any, b: any) => b.id - a.id);
      this.cdr.detectChanges();
    });
  }

  // --- BULUT KAYIT METOTLARI ---
  async davaKaydetCloud(d: DavaDosyasi) {
    if (!this.user) return;
    this.islemYapiyor = true;
    try { await setDoc(doc(this.db, 'artifacts', appId, 'users', this.user.uid, 'davalar', d.id.toString()), d); } 
    finally { this.islemYapiyor = false; }
  }

  async muvekkilKaydetCloud(m: Muvekkil) {
    if (!this.user) return;
    this.islemYapiyor = true;
    try { await setDoc(doc(this.db, 'artifacts', appId, 'users', this.user.uid, 'muvekkiller', m.id.toString()), m); } 
    finally { this.islemYapiyor = false; }
  }

  // --- ARAYÜZ VE DİĞER FONKSİYONLAR ---
  sayfaDegistir(s: SayfaTipi) {
    this.aktifSayfa = s;
    if (s !== 'detay') this.seciliDava = null;
    this.aramaMetni = '';
  }

  detayaGit(d: DavaDosyasi) {
    this.seciliDava = d;
    this.aktifSayfa = 'detay';
    this.aktifDetaySekmesi = 'notlar';
    this.yeniIslem = { tur: 'Vekalet Ücreti', tarih: new Date().toISOString().split('T')[0] };
  }

  getMenuClass(s: SayfaTipi): string {
    const base = "flex items-center gap-3 px-4 py-3 rounded-lg transition-all group cursor-pointer ";
    return (this.aktifSayfa === s || (s === 'davalar' && this.aktifSayfa === 'detay'))
      ? base + "bg-blue-600 text-white shadow-md"
      : base + "text-slate-400 hover:bg-slate-800 hover:text-white";
  }

  get filtrelenmisDavalar() {
    return this.davalar.filter(d => {
      const s = this.aramaMetni.toLowerCase();
      const mS = d.dosyaNo.toLowerCase().includes(s) || d.muvekkil.toLowerCase().includes(s) || d.mahkeme.toLowerCase().includes(s);
      const mD = this.durumFiltresi === 'Tümü' || d.durum === this.durumFiltresi;
      return mS && mD;
    });
  }

  dosyaFormunuAc(d?: DavaDosyasi) {
    this.formModu = d ? 'duzenle' : 'ekle';
    this.islemGorenDava = d ? { ...d } : { durum: 'Derdest', vekaletUcreti: 0 };
    this.davaFormAcik = true;
  }
  davaFormKapat() { this.davaFormAcik = false; }
  
  davaKaydet() {
    if (!this.islemGorenDava.dosyaNo || !this.islemGorenDava.muvekkilId) return alert("Dosya No ve Müvekkil zorunludur!");
    const m = this.muvekkiller.find(x => x.id == this.islemGorenDava.muvekkilId);
    const data: DavaDosyasi = {
      id: this.formModu === 'ekle' ? Date.now() : (this.islemGorenDava as DavaDosyasi).id,
      dosyaNo: this.islemGorenDava.dosyaNo!,
      muvekkilId: m!.id,
      muvekkil: m!.adSoyad,
      karsiTaraf: this.islemGorenDava.karsiTaraf || '-',
      mahkeme: this.islemGorenDava.mahkeme || '-',
      konu: this.islemGorenDava.konu || '-',
      durum: this.islemGorenDava.durum as any,
      istinafMahkemesi: this.islemGorenDava.durum === 'İstinaf/Temyiz' ? this.islemGorenDava.istinafMahkemesi : undefined,
      durusmaTarihi: this.islemGorenDava.durusmaTarihi,
      vekaletUcreti: this.islemGorenDava.vekaletUcreti || 0,
      notlar: this.islemGorenDava.notlar || '',
      finansalIslemler: this.islemGorenDava.finansalIslemler || [],
      evraklar: this.islemGorenDava.evraklar || []
    };
    this.davaKaydetCloud(data);
    this.davaFormKapat();
  }

  durumDegistir(d: DavaDosyasi) {
    const k = {...d};
    if (k.durum === 'Derdest') k.durum = 'İstinaf/Temyiz';
    else if (k.durum === 'İstinaf/Temyiz') { k.durum = 'Kapalı'; k.istinafMahkemesi = undefined; }
    else k.durum = 'Derdest';
    this.davaKaydetCloud(k);
  }

  muvekkilFormunuAc(m?: Muvekkil) {
    this.formModu = m ? 'duzenle' : 'ekle';
    this.islemGorenMuvekkil = m ? { ...m } : {};
    this.muvekkilFormAcik = true;
  }
  muvekkilFormKapat() { this.muvekkilFormAcik = false; }
  muvekkilKaydet() {
    if (!this.islemGorenMuvekkil.adSoyad) return alert("Ad Soyad zorunludur!");
    const data: Muvekkil = {
      id: this.formModu === 'ekle' ? Date.now() : (this.islemGorenMuvekkil as Muvekkil).id,
      adSoyad: this.islemGorenMuvekkil.adSoyad!,
      tcKimlik: this.islemGorenMuvekkil.tcKimlik || '',
      telefon: this.islemGorenMuvekkil.telefon || '',
      eposta: this.islemGorenMuvekkil.eposta || '',
      adres: this.islemGorenMuvekkil.adres || '',
      bankaBilgileri: this.islemGorenMuvekkil.bankaBilgileri || ''
    };
    this.muvekkilKaydetCloud(data);
    this.muvekkilFormKapat();
  }

  finansalIslemEkle() {
    if (!this.yeniIslem.tutar || !this.yeniIslem.aciklama) return;
    const islem: FinansalIslem = {
      id: Date.now(),
      tarih: this.yeniIslem.tarih || new Date().toISOString().split('T')[0],
      tur: this.yeniIslem.tur as any,
      tutar: this.yeniIslem.tutar,
      aciklama: this.yeniIslem.aciklama
    };
    const k = {...this.seciliDava!};
    if (!k.finansalIslemler) k.finansalIslemler = [];
    k.finansalIslemler.unshift(islem);
    this.davaKaydetCloud(k);
    this.yeniIslem = { tur: this.yeniIslem.tur, tarih: new Date().toISOString().split('T')[0], tutar: undefined, aciklama: '' };
  }
  finansalIslemSil(id: number) {
    const k = {...this.seciliDava!};
    k.finansalIslemler = k.finansalIslemler!.filter(x => x.id !== id);
    this.davaKaydetCloud(k);
  }

  evrakEkle() {
    if (!this.yeniEvrak.isim || !this.yeniEvrak.url) return;
    let url = this.yeniEvrak.url.trim();
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

    const e: EvrakBaglantisi = {
      id: Date.now(), isim: this.yeniEvrak.isim, url: url, tarih: new Date().toISOString()
    };
    const k = {...this.seciliDava!};
    if (!k.evraklar) k.evraklar = [];
    k.evraklar.unshift(e);
    this.davaKaydetCloud(k);
    this.yeniEvrak = {};
  }
  evrakSil(id: number) {
    const k = {...this.seciliDava!};
    k.evraklar = k.evraklar!.filter(x => x.id !== id);
    this.davaKaydetCloud(k);
  }

  getDavaFinans(dava: DavaDosyasi) {
    let vek = 0, g = 0, c = 0;
    (dava.finansalIslemler || []).forEach(i => {
      if (i.tur === 'Vekalet Ücreti') vek += i.tutar;
      if (i.tur === 'Masraf Avansı (Giriş)') g += i.tutar;
      if (i.tur === 'Masraf Harcaması (Çıkış)') c += i.tutar;
    });
    return { kalanVekalet: Math.max(0, (dava.vekaletUcreti || 0) - vek), emanetBakiye: g - c };
  }

  hesaplaMuvekkilFinans(mId: number) {
    let vb = 0, emb = 0;
    this.davalar.filter(d => d.muvekkilId === mId).forEach(d => {
      const f = this.getDavaFinans(d);
      vb += f.kalanVekalet;
      emb += f.emanetBakiye;
    });
    return { kalanVekaletBorcu: vb, emanetMasrafBakiyesi: emb };
  }

  getDurumClass(d: string) {
    if (d === 'Derdest') return "bg-green-100 text-green-700 border-green-200";
    if (d === 'İstinaf/Temyiz') return "bg-orange-100 text-orange-700 border-orange-200";
    return "bg-slate-100 text-slate-500 border-slate-200";
  }

  formatPara(v: number) { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v || 0); }
  formatTarih(s: string) { return new Date(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  formatTarihGun(s: string) { return new Date(s).getDate().toString(); }
  formatTarihAy(s: string) { return new Date(s).toLocaleDateString('tr-TR', { month: 'short' }); }
  formatTarihYil(s: string) { return new Date(s).getFullYear().toString(); }
  formatTarihKisa(s: string) { return s ? new Date(s).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; }
  hesaplaKalanGun(s: string) {
    const fark = Math.ceil((new Date(s).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
    return fark < 0 ? 'Geçti' : (fark === 0 ? 'Bugün' : fark + ' Gün Kaldı');
  }

  silmeOnayiIste(id: number, t: 'dava'|'muvekkil') { if(t === 'dava') this.silinecekDavaId = id; else this.silinecekMuvekkilId = id; }
  silmeIptal() { this.silinecekDavaId = null; this.silinecekMuvekkilId = null; }
  
  guvenliUrl(url: string) { return url; }
  
  async silmeyiOnayla() {
    if (!this.user) return;
    try {
      if (this.silinecekDavaId) {
        await deleteDoc(doc(this.db, 'artifacts', appId, 'users', this.user.uid, 'davalar', this.silinecekDavaId.toString()));
      } else if (this.silinecekMuvekkilId) {
        if (this.davalar.some(d => d.muvekkilId === this.silinecekMuvekkilId)) return alert("Önce dosyaları silmelisiniz!");
        await deleteDoc(doc(this.db, 'artifacts', appId, 'users', this.user.uid, 'muvekkiller', this.silinecekMuvekkilId.toString()));
      }
    } catch(e) {}
    this.silmeIptal();
  }
}
bootstrapApplication(App);