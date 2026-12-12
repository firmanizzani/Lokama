package server

import "testing"

func TestBusinessContactValidation(t *testing.T) {
	localPhone := "0812-3456-7890"
	if !(&businessContactInput{OwnerPhone: &localPhone}).valid() || localPhone != "6281234567890" {
		t.Fatal("local phone was not normalized to 62")
	}
	for _, phone := range []string{"", "081234567890", "+62 812-3456-7890", "6281581238231"} {
		input := businessContactInput{OwnerPhone: &phone}
		if !input.valid() {
			t.Errorf("valid phone rejected: %q", phone)
		}
	}
	for _, phone := range []string{"0815812381231", "62815812381231", "08xx-xxxx-0001", "javascript:alert(1)", "123", "+62<script>", "call me"} {
		input := businessContactInput{OwnerPhone: &phone}
		if input.valid() {
			t.Errorf("invalid phone accepted: %q", phone)
		}
	}
	visibility := "everyone"
	if (&businessContactInput{PhoneVisibility: &visibility}).valid() {
		t.Fatal("invalid visibility accepted")
	}
}
