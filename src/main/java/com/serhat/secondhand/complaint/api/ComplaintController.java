package com.serhat.secondhand.complaint.api;
import io.swagger.v3.oas.annotations.tags.Tag;

import com.serhat.secondhand.complaint.AppealRequest;
import com.serhat.secondhand.complaint.ComplaintDto;
import com.serhat.secondhand.complaint.ReceivedComplaintDto;
import com.serhat.secondhand.complaint.ComplaintRequest;
import com.serhat.secondhand.complaint.application.ComplaintService;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/complaints")
@Tag(name = "Complaint", description = "Complaint operations")
public class ComplaintController {

    private final ComplaintService complaintService;

    @PostMapping
    public ResponseEntity<ComplaintDto> createComplaint(@RequestBody @Valid ComplaintRequest complaintRequest,
                                             @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(complaintService.createComplaint(currentUser.id(),complaintRequest));
    }

    @PostMapping("/{complaintId}/appeal")
    public ResponseEntity<ReceivedComplaintDto> appeal(@PathVariable String complaintId,
                                    @RequestBody @Valid AppealRequest appealRequest,
                                    @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(complaintService.submitAppeal(currentUser.id(), complaintId, appealRequest));
    }
}
