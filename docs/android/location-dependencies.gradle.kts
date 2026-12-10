// Merge into android/app/build.gradle.kts (or translate to Groovy).
// Pin versions after testing against the generated Capacitor 8 project.
dependencies {
    implementation("com.google.android.gms:play-services-location:21.3.0")
    implementation("androidx.work:work-runtime-ktx:2.10.1")
    implementation("androidx.room:room-runtime:2.7.1")
    implementation("androidx.room:room-ktx:2.7.1")
    // Enable KSP with a version matching the project's Kotlin version, then:
    // ksp("androidx.room:room-compiler:2.7.1")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}