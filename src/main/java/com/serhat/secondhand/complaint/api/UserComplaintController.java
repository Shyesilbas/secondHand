package com.serhat.secondhand.complaint.api;

import com.serhat.secondhand.complaint.ComplaintDto;
import com.serhat.secondhand.complaint.ReceivedComplaintDto;
import com.serhat.secondhand.complaint.application.ComplaintService;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Complaints the current user filed and complaints about them. */
@RestController
@RequestMapping("/api/v1/users/me/complaints")
@RequiredArgsConstructor
@Tag(name = "Complaint", description = "Complaint operations")
public class UserComplaintController {

    private final ComplaintService complaintService;

    @GetMapping
    public ResponseEntity<List<ComplaintDto>> getMyComplaints(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(complaintService.getUserComplaints(currentUser.id()));
    }

    @GetMapping("/received")
    public ResponseEntity<List<ReceivedComplaintDto>> getComplaintsAboutMe(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(Result.success(complaintService.getComplaintsAboutUser(currentUser.id())));
    }
}
