// 📅 EĞİTİM DÖNEMİ (kullanıcı 12-12): piyasa yapısı 2017'den sonra değişti (sert düşüş/yükseliş yapısı) → tüm ölçüm ve eğitim örneklemi 2017-01-01'den başlar.
// Veri ısınma için daha önce çekilir (EMA200, 12 ay momentum, VIX ortalaması); örneklem (olay/işlem tarihi) TRAIN_FROM öncesini saymaz.
// Opsiyon verisi (Alpaca) Şubat 2024'ten, gün içi kurulumlar son N gün — onlar kendi sınırında. Denemek için: TRAIN_FROM=2015-01-01 node research/…
export const TRAIN_FROM = process.env.TRAIN_FROM || "2017-01-01";
export const SPLIT_FROM = process.env.SPLIT_FROM || "2022-01-01";   // eğitim [TRAIN_FROM, SPLIT_FROM) ↔ test [SPLIT_FROM, bugün)
export const warmFrom = (days = 450) => new Date(Date.parse(TRAIN_FROM) - days * 864e5).toISOString().slice(0, 10);
export const inTrain = d => (typeof d === "number" ? new Date(d).toISOString().slice(0, 10) : String(d).slice(0, 10)) >= TRAIN_FROM;
