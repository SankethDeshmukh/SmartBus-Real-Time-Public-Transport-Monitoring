#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <TinyGPSPlus.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// ========== EDIT THESE ==========
const char* WIFI_SSID = "WIFI_NAME";
const char* WIFI_PASS = "WIFI_PASSWORD";
const char* DB_URL    = "https://test-esp-2ec01-default-rtdb.asia-southeast1.firebasedatabase.app";
#define BUS_ID "BUS01"  // For 2nd ESP change to BUS02
// ================================

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

TinyGPSPlus gps;
unsigned long lastUp = 0;
unsigned long lastDisplay = 0;
int lastCode = 0;
String oledStatus = "Starting...";

void showDisplay(String line1, String line2, String line3, String line4) {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println(line1);
  display.println(line2);
  display.println(line3);
  display.println(line4);
  display.display();
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== SmartBus Firebase + OLED ===");
  Serial.print("BUS: "); Serial.println(BUS_ID);

  // OLED Init
  Wire.begin(21, 22);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED Failed! Check wiring - SDA 21 SCL 22");
    // Continue without OLED - Firebase still works
  } else {
    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(0, 10);
    display.println("SmartBus");
    display.println(BUS_ID);
    display.println("Starting...");
    display.display();
    Serial.println("[OLED] Started ✅");
  }

  Serial2.begin(9600, SERIAL_8N1, 16, 17);
  Serial.println("[GPS] Started 9600");

  showDisplay("SmartBus " + String(BUS_ID), "WiFi Connecting...", WIFI_SSID, "");

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("[WiFi] Connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n[WiFi] Connected ✅");
  Serial.print("IP: "); Serial.println(WiFi.localIP());
  showDisplay("SmartBus " + String(BUS_ID), "WiFi Connected", WiFi.localIP().toString(), "Waiting GPS...");
}

void loop() {
  while (Serial2.available()) gps.encode(Serial2.read());

  // Update OLED every 500ms - fast, smooth
  if (millis() - lastDisplay >= 500) {
    lastDisplay = millis();
    String latStr = gps.location.isValid() ? String(gps.location.lat(), 6) : "--";
    String lngStr = gps.location.isValid() ? String(gps.location.lng(), 6) : "--";
    float spd = gps.speed.isValid() ? gps.speed.kmph() : 0;
    if (spd < 1.5) spd = 0;

    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(0, 0);
    // Line 1: BUS + WiFi + Sats
    display.print("BUS "); display.print(BUS_ID);
    display.print(" S:"); display.print(gps.satellites.isValid() ? gps.satellites.value() : 0);
    display.print(" "); display.print(WiFi.status() == WL_CONNECTED ? "WIFI" : "NO WIFI");
    // Line 2: Lat
    display.setCursor(0, 12);
    display.print("Lat: "); display.print(latStr);
    // Line 3: Lng
    display.setCursor(0, 22);
    display.print("Lng: "); display.print(lngStr);
    // Line 4: Speed
    display.setCursor(0, 32);
    display.print("Speed: "); display.print(spd, 1); display.print(" km/h");
    // Line 5: Status
    display.setCursor(0, 44);
    if (!gps.location.isValid()) {
      display.print("GPS: Waiting Fix...");
    } else if (lastCode == 200) {
      display.print("Firebase: SENT OK");
    } else if (lastCode == 0) {
      display.print("Firebase: Waiting...");
    } else {
      display.print("Firebase: FAIL "); display.print(lastCode);
    }
    // Line 6: Time
    display.setCursor(0, 54);
    display.print(oledStatus);
    display.display();
  }

  if (millis() - lastUp >= 2000) {
    lastUp = millis();

    Serial.println("-----");
    Serial.print("Sats: "); Serial.println(gps.satellites.value());
    Serial.print("Lat: "); Serial.println(gps.location.isValid() ? String(gps.location.lat(), 6) : "--");
    Serial.print("Lng: "); Serial.println(gps.location.isValid() ? String(gps.location.lng(), 6) : "--");

    if (!gps.location.isValid()) {
      Serial.println("Waiting for GPS Fix...");
      oledStatus = "Take Outside!";
      return;
    }

    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("No WiFi - Reconnecting...");
      oledStatus = "WiFi Reconnect...";
      WiFi.reconnect();
      return;
    }

    float speed = gps.speed.isValid() ? gps.speed.kmph() : 0;
    if (speed < 1.5) speed = 0;
    char body[160];
    snprintf(body, sizeof body,
             "{\"latitude\":%.6f,\"longitude\":%.6f,\"speed\":%.1f,\"timestamp\":%ld}",
             gps.location.lat(), gps.location.lng(), speed, (long)time(nullptr));

    Serial.print("Sending: "); Serial.println(body);

    WiFiClientSecure c; c.setInsecure();
    HTTPClient h;
    h.begin(c, String(DB_URL) + "/buses/" + BUS_ID + ".json");
    h.addHeader("Content-Type", "application/json");
    int code = h.PUT(body);
    lastCode = code;
    Serial.print("Firebase Response: "); Serial.println(code);
    if (code == 200) {
      Serial.println("Sent to Firebase ✅");
      oledStatus = "Live on Map!";
    } else {
      Serial.println("Failed ❌ Check Rules");
      oledStatus = "Firebase Fail!";
    }
    h.end();
  }
}