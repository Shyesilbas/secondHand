package com.serhat.secondhand.listing.application.vehicle;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Fills years, power and engine capacity from catalog names ("Golf (2012–2020, Mk7)", "1.6 TDI 115") when the file omits them. */
final class VehicleNameParser {

    private static final Pattern YEARS = Pattern.compile("\\b(19\\d\\d|20\\d\\d)\\s*[-–—]\\s*(19\\d\\d|20\\d\\d)?");
    private static final Pattern HORSE_POWER = Pattern.compile("\\b(\\d{2,4})\\s*(?:hp|bg|ps|bhp)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern CAPACITY_CC = Pattern.compile("\\b(\\d{2,4})\\s*cc\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern CAPACITY_LITERS = Pattern.compile("\\b([1-6]\\.[0-9])\\b");
    private static final Pattern TRAILING_HORSE_POWER = Pattern.compile(
            "(?:TDI|TSI|TFSI|CDTI|dCi|EcoBoost|D-4D|BlueHDi|PureTech|VTEC|CRDi|T-GDI|TwinPower)\\s+(\\d{2,3})\\b");

    /** {@code end} is null for an open range ("2018–"). */
    record Years(Integer start, Integer end) {
    }

    record EngineSpecs(Integer horsePower, Integer capacity) {
    }

    private VehicleNameParser() {
    }

    static Years years(String name) {
        Matcher m = YEARS.matcher(name);
        return m.find()
                ? new Years(Integer.valueOf(m.group(1)), m.group(2) == null ? null : Integer.valueOf(m.group(2)))
                : new Years(null, null);
    }

    static EngineSpecs engineSpecs(String name) {
        Integer horsePower = firstInt(HORSE_POWER, name);
        if (horsePower == null) {
            horsePower = firstInt(TRAILING_HORSE_POWER, name);
        }
        Integer capacity = firstInt(CAPACITY_CC, name);
        if (capacity == null) {
            Matcher liters = CAPACITY_LITERS.matcher(name);
            capacity = liters.find() ? (int) Math.round(Double.parseDouble(liters.group(1)) * 1000) : null;
        }
        return new EngineSpecs(horsePower, capacity);
    }

    private static Integer firstInt(Pattern pattern, String name) {
        Matcher m = pattern.matcher(name);
        return m.find() ? Integer.valueOf(m.group(1)) : null;
    }
}
