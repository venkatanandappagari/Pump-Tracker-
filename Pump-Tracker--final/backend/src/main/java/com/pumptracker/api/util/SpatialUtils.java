package com.pumptracker.api.util;

import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.Point;
import org.locationtech.jts.geom.PrecisionModel;

/**
 * Utility for converting lat/lng doubles to JTS spatial objects.
 * Uses SRID 4326 (WGS 84 — standard GPS coordinate system).
 */
public final class SpatialUtils {

    private static final int SRID = 4326;
    private static final GeometryFactory GEOMETRY_FACTORY =
            new GeometryFactory(new PrecisionModel(), SRID);

    private SpatialUtils() {}

    /**
     * Creates a JTS Point from latitude and longitude.
     * Note: JTS stores (X=longitude, Y=latitude) — matches MySQL convention.
     */
    public static Point createPoint(double latitude, double longitude) {
        Coordinate coordinate = new Coordinate(longitude, latitude);
        Point point = GEOMETRY_FACTORY.createPoint(coordinate);
        point.setSRID(SRID);
        return point;
    }

    public static double extractLatitude(Point point) {
        return point != null ? point.getY() : 0.0;
    }

    public static double extractLongitude(Point point) {
        return point != null ? point.getX() : 0.0;
    }
}
