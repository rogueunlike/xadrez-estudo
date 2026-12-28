# Mantem a ponte JavaScript -> Kotlin intacta caso minificacao seja ativada no futuro
-keepclassmembers class com.miguel.estudoxadrez.MainActivity$AndroidAppBridge {
    @android.webkit.JavascriptInterface <methods>;
}
