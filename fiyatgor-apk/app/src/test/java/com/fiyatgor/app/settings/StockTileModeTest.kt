package com.fiyatgor.app.settings

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class StockTileModeTest {
    @Test fun defaultAndUnknownValuesStayOnStockCode() {
        assertEquals(StockTileMode.STOCK_CODE, StockTileMode.fromPref(null))
        assertEquals(StockTileMode.STOCK_CODE, StockTileMode.fromPref(""))
        assertEquals(StockTileMode.STOCK_CODE, StockTileMode.fromPref("5"))
        assertEquals(StockTileMode.STOCK_CODE, StockTileMode.fromPref("stock_code"))
        assertNull(StockTileMode.STOCK_CODE.priceList)
    }

    @Test fun priceListOptionsMapToThatListOnly() {
        assertEquals(1, StockTileMode.fromPref("1").priceList)
        assertEquals(2, StockTileMode.fromPref("2").priceList)
        assertEquals(3, StockTileMode.fromPref("3").priceList)
        assertEquals(4, StockTileMode.fromPref("4").priceList)
    }

    @Test fun tileTitleAndValue() {
        assertEquals("STOK KODU", StockTileMode.STOCK_CODE.tileTitle)
        assertEquals("ST002", StockTileMode.STOCK_CODE.tileValue("ST002", null))

        assertEquals("1. FİYAT", StockTileMode.LIST_1.tileTitle)
        assertEquals("2. FİYAT", StockTileMode.LIST_2.tileTitle)
        assertEquals("3. FİYAT", StockTileMode.LIST_3.tileTitle)
        assertEquals("4. FİYAT", StockTileMode.LIST_4.tileTitle)
        assertEquals("TSF4250", StockTileMode.LIST_1.tileValue("ST002", 42.50))
        assertEquals(StockTileMode.MISSING, StockTileMode.LIST_1.tileValue("ST002", null))
        assertEquals("—", StockTileMode.LIST_3.tileValue("ST002", null))
    }
}
