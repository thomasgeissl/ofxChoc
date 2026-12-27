// Run with ofJsRuntime -f ofJsRuntime/tests/utils.js
function check(value, label) {
    if (!value) throw Error(label);
}
check(of.getFrameNum() >= 0 && of.getElapsedTimef() >= 0, "time");
check(of.getUnixTimeMillis() > 0 && of.getCurrentTime().seconds >= 0, "clock");
check(of.getTimestampString().length > 0 && of.getTimestampString("%Y") === String(of.getYear()), "timestamp");
check(of.getEnv("OFXCHOC_TEST_MISSING_ENV_71", "fallback") === "fallback", "env");
check(of.getVersionInfo().length > 0 && Number.isInteger(of.getTargetPlatform()), "version");
const parts = of.splitString(" a , , b ", ",", true, true);
check(Array.isArray(parts) && of.joinString(parts, "-") === "a-b", "split/join");
check(of.joinString([], ",") === "", "empty join");
check(of.stringReplace("a+a", "a", "foo") === "foo+foo", "replace");
check(of.stringTimesInString("ababa", "ab") === 2, "count");
check(of.toUpper(of.trim(" hello ")) === "HELLO", "trim");
check(of.utf8Length("aé🐈") === 3 && of.utf8Substring("aé🐈", 1, 1) === "é", "unicode");
check(of.utf8Append("a", 233) === "aé" && of.utf8ToString(233) === "é", "append");
check(of.utf8Erase(of.utf8Insert("ab", 1, 233), 1, 1) === "ab", "edit");
check(of.toString(1.25, 2) === "1.25" && of.toString(7, 3, "0") === "007", "format");
check(of.toInt("42") === 42 && of.toDouble("3.5") === 3.5 && of.toBool("true"), "parse");
check(of.hexToInt(of.toHex(255)) === 255 && of.hexToString(of.toHex("abc")) === "abc", "hex");
check(of.binaryToInt(of.toBinary(42)) === 42 && of.binaryToString(of.toBinary("abc")) === "abc", "binary");
for (const bad of [() => of.stringReplace("a", "", "a"), () => of.stringTimesInString("a", ""),
                   () => of.joinString([1], ","), () => of.utf8ToString(0xd800), () => of.binaryToInt("bad")]) {
    let rejected = false;
    try { bad(); } catch (_) { rejected = true; }
    check(rejected, "expected invalid argument error");
}
console.log("UTILS PASS");
