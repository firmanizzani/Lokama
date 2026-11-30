package server

import (
	"bytes"
	"strings"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestCatalogImportReadsCSVAndXLSX(t *testing.T) {
	csv := "sku,nama,kategori,satuan,harga,stok_awal\nA01,Brownies,makanan,kotak,12000,2\n"
	rows, err := readImportFile(strings.NewReader(csv), ".csv")
	if err != nil || len(rows) != 1 || rows[0][0] != "A01" {
		t.Fatalf("CSV = %v, %v", rows, err)
	}
	file := excelize.NewFile()
	defer file.Close()
	names := file.GetSheetList()
	if err = file.SetSheetRow(names[0], "A1", &importHeaders); err != nil {
		t.Fatal(err)
	}
	if err = file.SetSheetRow(names[0], "A2", &rows[0]); err != nil {
		t.Fatal(err)
	}
	var xlsx bytes.Buffer
	if err = file.Write(&xlsx); err != nil {
		t.Fatal(err)
	}
	result, err := readImportFile(&xlsx, ".xlsx")
	if err != nil || len(result) != 1 || result[0][5] != "2" {
		t.Fatalf("XLSX = %v, %v", result, err)
	}
	bad := validateImportRow(0, rows[0], map[string]bool{"makanan": true}, map[string]bool{"A01": true}, map[string]int{})
	if len(bad.Errors) != 1 {
		t.Fatalf("expected one duplicate error, got %v", bad.Errors)
	}
}
