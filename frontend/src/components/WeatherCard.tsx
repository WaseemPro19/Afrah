// بطاقة طقس يوم المناسبة في نموذج الحجز
// إذا ما توفرت بيانات الطقس بعرض ملاحظة أو بخفي البطاقة بدون اختراع معلومات
import { useWeather } from "../hooks/useWeather";
import { tr } from "../prefs/i18n";
import LoadingSpinner from "./LoadingSpinner";

// رموز حالات الطقس ومعانيها بالعربي حسب تصنيف المنظمة العالمية للأرصاد الجوية
const WMO: Record<number, [string, string]> = {
  0: ["صافٍ", "☀️"],
  1: ["غالباً صافٍ", "🌤️"],
  2: ["غائم جزئياً", "⛅"],
  3: ["غائم", "☁️"],
  45: ["ضباب", "🌫️"],
  48: ["ضباب كثيف", "🌫️"],
  51: ["رذاذ خفيف", "🌦️"],
  53: ["رذاذ", "🌦️"],
  55: ["رذاذ كثيف", "🌦️"],
  56: ["رذاذ متجمد", "🌦️"],
  57: ["رذاذ متجمد كثيف", "🌦️"],
  61: ["مطر خفيف", "🌧️"],
  63: ["مطر", "🌧️"],
  65: ["مطر غزير", "🌧️"],
  66: ["مطر متجمد", "🌧️"],
  67: ["مطر متجمد غزير", "🌧️"],
  71: ["ثلوج خفيفة", "🌨️"],
  73: ["ثلوج", "🌨️"],
  75: ["ثلوج كثيفة", "❄️"],
  77: ["حبيبات ثلج", "🌨️"],
  80: ["زخات مطر خفيفة", "🌦️"],
  81: ["زخات مطر", "🌦️"],
  82: ["زخات مطر غزيرة", "🌧️"],
  85: ["زخات ثلج", "🌨️"],
  86: ["زخات ثلج كثيفة", "🌨️"],
  95: ["عاصفة رعدية", "⛈️"],
  96: ["عاصفة رعدية مع برد", "⛈️"],
  99: ["عاصفة رعدية مع برد كثيف", "⛈️"],
};

export default function WeatherCard({ date }: { date: string }) {
  const q = useWeather(date);
  if (q.isLoading)
    return (
      <div
        className="hb-weather hb-weather--wait"
        data-testid="weather-loading"
      >
        <LoadingSpinner variant="inline" size="sm" />
      </div>
    );
  const w = q.data;
  if (q.isError || !w)
    return (
      <div className="hb-weather hb-weather--note" data-testid="weather-note">
        {tr("تعذّر تحميل توقعات الطقس حالياً")}
      </div>
    );
  if (!w.available) {
    if (w.reason === "tooFar")
      return (
        <div className="hb-weather hb-weather--note" data-testid="weather-note">
          {tr("توقعات الطقس لهذا اليوم ستتوفر قبل موعده بحوالي 16 يوماً")}
        </div>
      );
    if (w.reason === "unavailable")
      return (
        <div className="hb-weather hb-weather--note" data-testid="weather-note">
          {tr("تعذّر تحميل توقعات الطقس حالياً")}
        </div>
      );
    return null; // إذا ما توفرت الإحداثيات أو كان التاريخ بالماضي ما بعرض أي شيء
  }
  const [label, icon] = WMO[w.weatherCode ?? -1] ?? [
    "حالة الطقس غير محددة",
    "🌡️",
  ];
  return (
    <div className="hb-weather" data-testid="weather-card">
      <div className="hb-weather-head">
        <span className="hb-weather-icon" aria-hidden="true">
          {icon}
        </span>
        <div>
          <div className="hb-weather-title">
            {tr("توقعات الطقس يوم مناسبتك")}
          </div>
          <div className="hb-weather-cond" data-testid="weather-cond">
            {tr(label)}
          </div>
        </div>
      </div>
      <div className="hb-weather-grid">
        <div className="hb-weather-cell">
          <span className="hb-weather-k">{tr("درجة الحرارة")}</span>
          <span className="hb-weather-v" data-testid="weather-temp">
            {w.tempMax}° / {w.tempMin}°
          </span>
          <span className="hb-weather-s">{tr("عظمى / صغرى (°م)")}</span>
        </div>
        {w.rainProbability != null && (
          <div className="hb-weather-cell">
            <span className="hb-weather-k">{tr("احتمال الأمطار")}</span>
            <span className="hb-weather-v" data-testid="weather-rain">
              {w.rainProbability}%
            </span>
          </div>
        )}
        <div className="hb-weather-cell">
          <span className="hb-weather-k">{tr("سرعة الرياح")}</span>
          <span className="hb-weather-v" data-testid="weather-wind">
            {w.windSpeed}
          </span>
          <span className="hb-weather-s">{tr("كم/ساعة")}</span>
        </div>
      </div>
      <div className="hb-weather-credit">
        {tr("بيانات الطقس:")}{" "}
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open-Meteo
        </a>
      </div>
    </div>
  );
}
