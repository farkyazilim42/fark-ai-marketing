package com.fiyatgor.app.settings

import com.fiyatgor.app.db.TsfFormat

/**
 * What the product card's stock tile shows. Preference labels are exactly
 * STOK KODU, 1.FİYAT, 2.FİYAT, 3.FİYAT, 4.FİYAT. The tile title inserts a space
 * after the number ("1. FİYAT").
 */
enum class StockTileMode(val prefValue: String, val priceList: Int?) {
    STOCK_CODE("stock_code", null),
    LIST_1("1", 1),
    LIST_2("2", 2),
    LIST_3("3", 3),
    LIST_4("4", 4);

    val tileTitle: String
        get() = if (priceList == null) "STOK KODU" else "$priceList. FİYAT"

    /** Stock code, or TSF plus kuruş. A missing list row is [MISSING], never another list. */
    fun tileValue(stockCode: String, listPrice: Double?): String =
        if (priceList == null) stockCode else listPrice?.let(TsfFormat::format) ?: MISSING

    companion object {
        const val MISSING = "—"

        fun fromPref(value: String?): StockTileMode =
            values().firstOrNull { it.prefValue == value?.trim() } ?: STOCK_CODE
    }
}
