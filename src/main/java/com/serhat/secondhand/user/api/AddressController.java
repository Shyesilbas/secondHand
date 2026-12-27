package com.serhat.secondhand.user.api;

import jakarta.validation.Valid;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.user.application.AddressService;
import com.serhat.secondhand.user.domain.dto.AddressDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users/addresses")
@RequiredArgsConstructor
@Tag(name = "Address", description = "Address operations")
public class AddressController {
    private final AddressService addressService;

    @GetMapping
    public ResponseEntity<List<AddressDto>> getAddresses(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(addressService.getAddressesByUserId(user.id()));
    }

    @PostMapping
    public ResponseEntity<AddressDto> addAddress(@Valid @RequestBody AddressDto addressDto, @AuthenticationPrincipal AuthenticatedUser user) {
        return ResultResponses.ok(addressService.addAddress(user.id(), addressDto));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AddressDto> updateAddress(@PathVariable Long id,
                                           @Valid @RequestBody AddressDto addressDto,
                                           @AuthenticationPrincipal AuthenticatedUser user) {
        return ResultResponses.ok(addressService.updateAddress(id, user.id(), addressDto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAddress(@PathVariable Long id,
                                           @AuthenticationPrincipal AuthenticatedUser user) {
        return ResultResponses.noContent(addressService.deleteAddress(id, user.id()));
    }

    @PostMapping("/{id}/main")
    public ResponseEntity<Void> setMainAddress(@PathVariable Long id,
                                            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResultResponses.ok(addressService.setMainAddress(id, user.id()));
    }
}