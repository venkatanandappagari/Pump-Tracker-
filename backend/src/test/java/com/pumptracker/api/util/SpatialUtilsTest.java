package com.pumptracker.api.util;

import org.junit.jupiter.api.Test;
import org.locationtech.jts.geom.Point;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class SpatialUtilsTest {

    private static final int SRID = 4326;

    @Test
    void createPoint_storesLatLngCorrectly() {
        double lat = 51.5074;
        double lon = -0.1278;

        Point point = SpatialUtils.createPoint(lat, lon);

        // JTS stores x=longitude, y=latitude
        assertThat(point.getY()).isCloseTo(lat, within(1e-9));
        assertThat(point.getX()).isCloseTo(lon, within(1e-9));
    }

    @Test
    void createPoint_setsSrid4326() {
        Point point = SpatialUtils.createPoint(10.0, 20.0);
        assertThat(point.getSRID()).isEqualTo(SRID);
    }

    @Test
    void extractLatitude_returnsYCoordinate() {
        Point point = SpatialUtils.createPoint(48.8566, 2.3522);
        assertThat(SpatialUtils.extractLatitude(point)).isCloseTo(48.8566, within(1e-9));
    }

    @Test
    void extractLongitude_returnsXCoordinate() {
        Point point = SpatialUtils.createPoint(48.8566, 2.3522);
        assertThat(SpatialUtils.extractLongitude(point)).isCloseTo(2.3522, within(1e-9));
    }

    @Test
    void extractLatitude_nullPoint_returnsZero() {
        assertThat(SpatialUtils.extractLatitude(null)).isEqualTo(0.0);
    }

    @Test
    void extractLongitude_nullPoint_returnsZero() {
        assertThat(SpatialUtils.extractLongitude(null)).isEqualTo(0.0);
    }

    @Test
    void createPoint_equatorPrimeMeridian() {
        Point point = SpatialUtils.createPoint(0.0, 0.0);
        assertThat(point.getX()).isEqualTo(0.0);
        assertThat(point.getY()).isEqualTo(0.0);
    }

    @Test
    void createPoint_negativeCoordinates() {
        Point point = SpatialUtils.createPoint(-33.8688, -70.6693);
        assertThat(point.getY()).isCloseTo(-33.8688, within(1e-9));
        assertThat(point.getX()).isCloseTo(-70.6693, within(1e-9));
    }
}
